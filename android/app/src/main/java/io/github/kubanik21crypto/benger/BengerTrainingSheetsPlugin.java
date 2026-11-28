package io.github.kubanik21crypto.benger;

import android.content.Intent;
import android.os.SystemClock;
import android.content.Context;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.*;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.net.ssl.HttpsURLConnection;

/** Typed training source transport. GET only. No destination writes, credentials in JS bridge or persisted payload. */
@CapacitorPlugin(name="BengerTrainingSheets")
public final class BengerTrainingSheetsPlugin extends Plugin {
    private static final AtomicBoolean busy=new AtomicBoolean(false);
    private final ExecutorService executor=Executors.newSingleThreadExecutor();
    private volatile boolean destroyed;
    private final ScheduledThreadPoolExecutor timeouts=new ScheduledThreadPoolExecutor(1);
    private volatile PickerFlow picker;
    private static final class PickerFlow {
        final PluginCall call;
        final AtomicBoolean done=new AtomicBoolean(),processing=new AtomicBoolean();
        volatile BengerGoogleAuthPlugin.SheetLease lease;
        BrowserPickerSession server;
        ScheduledFuture<?> timeout;
        boolean paused;
        final long started=SystemClock.elapsedRealtime();
        boolean expired(){return SystemClock.elapsedRealtime()-started>=BrowserPickerSession.TTL_MS;}
        PickerFlow(PluginCall call,BengerGoogleAuthPlugin.SheetLease lease){this.call=call;this.lease=lease;}
    }
    @Override public void load(){timeouts.setRemoveOnCancelPolicy(true);}
    private static final class Fault extends Exception {final String code;Fault(String code){this.code=code;}}
    private interface Work{JSObject run(BengerGoogleAuthPlugin auth,BengerGoogleAuthPlugin.SheetLease lease) throws Exception;}
    private BengerGoogleAuthPlugin auth(){return (BengerGoogleAuthPlugin)getBridge().getPlugin("BengerGoogleAuth").getInstance();}
    private android.content.SharedPreferences prefs(){return getContext().getSharedPreferences("benger-training-source-v1",Context.MODE_PRIVATE);}
    private boolean pickerConfigured(){return BuildConfig.BENGER_RECIPE_PICKER_ENABLED&&BuildConfig.BENGER_PICKER_API_KEY.matches("AIza[0-9A-Za-z_-]{20,100}")&&BuildConfig.BENGER_PICKER_APP_ID.matches("[0-9]{5,30}");}
    private JSONObject saved(BengerGoogleAuthPlugin.SheetLease lease)throws Exception{String raw=prefs().getString(RecipeSourceProtocol.account(lease.account),null);return raw==null?null:new JSONObject(raw);}
    private JSObject status() throws Exception {BengerGoogleAuthPlugin.SheetLease lease=auth().sheetLease();JSONObject binding=lease==null?null:saved(lease);JSObject s=new JSObject();s.put("kind","training-plan");s.put("lastCheck",binding==null?0:binding.optLong("lastCheck",0));s.put("configured",BuildConfig.BENGER_GOOGLE_AUTH_ENABLED);s.put("pickerConfigured",pickerConfigured());s.put("connected",lease!=null);s.put("accountKey",lease==null?JSONObject.NULL:RecipeSourceProtocol.account(lease.account));s.put("linked",binding!=null);s.put("sourceId",binding==null?JSONObject.NULL:binding.getString("id"));s.put("name",binding==null?JSONObject.NULL:binding.getString("name"));s.put("bindingKey",binding==null?JSONObject.NULL:binding.getString("revision"));return s;}
    private void reject(PluginCall call,String code){call.reject("Nie potwierdzono odczytu źródła treningów.",code);}
    private boolean online(){try{ConnectivityManager cm=(ConnectivityManager)getContext().getSystemService(Context.CONNECTIVITY_SERVICE);NetworkCapabilities c=cm.getNetworkCapabilities(cm.getActiveNetwork());return c!=null&&c.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);}catch(Exception ignored){return false;}}
    private void work(PluginCall call,Work work){getActivity().runOnUiThread(()->{if(destroyed||!busy.compareAndSet(false,true)){reject(call,"busy");return;}try{BengerGoogleAuthPlugin a=auth();BengerGoogleAuthPlugin.SheetLease lease=a.sheetLease();if(lease==null)throw new Fault("authorization-required");if(!online())throw new Fault("offline");if(BengerGoogleSheetsPlugin.busy())throw new Fault("busy");executor.execute(()->{try{JSObject result=work.run(a,lease);if(!a.leaseCurrent(lease))throw new Fault("authorization-required");if(!destroyed)call.resolve(result);}catch(Fault f){if(!destroyed)reject(call,f.code);}catch(TrainingSourceProtocol.Invalid e){if(!destroyed)reject(call,e.code);}catch(Exception ignored){if(!destroyed)reject(call,"source-invalid");}finally{busy.set(false);}});}catch(Fault f){busy.set(false);reject(call,f.code);}catch(Exception ignored){busy.set(false);reject(call,"source-invalid");}});}
    private JSONObject get(BengerGoogleAuthPlugin a,BengerGoogleAuthPlugin.SheetLease lease,TrainingSourceProtocol p,String endpoint) throws Exception {
        if(destroyed||!a.leaseCurrent(lease))throw new Fault("authorization-required");if(!online())throw new Fault("offline");
        String metadata="https://www.googleapis.com/drive/v3/files/"+p.SOURCE_ID+"?fields=id,name,mimeType,trashed,version";
        if(!endpoint.equals(metadata)&&!endpoint.equals(p.endpoint())&&!endpoint.startsWith("https://sheets.googleapis.com/v4/spreadsheets/"+p.SOURCE_ID+"?includeGridData=true&ranges="+TrainingSourceProtocol.TAB+"!M"))throw new Fault("source-invalid");
        HttpsURLConnection c=(HttpsURLConnection)new URL(endpoint).openConnection();c.setUseCaches(false);c.setRequestProperty("Cache-Control","no-cache");c.setRequestMethod("GET");c.setInstanceFollowRedirects(false);c.setConnectTimeout(15000);c.setReadTimeout(20000);c.setRequestProperty("Authorization","Bearer "+lease.bearer);c.setRequestProperty("Accept","application/json");
        try{int status=c.getResponseCode();if(status==401){getActivity().runOnUiThread(()->a.invalidateSheetToken(lease));throw new Fault("authorization-required");}if(status==400)throw new Fault("training-tab");if(status==403||status==404)throw new Fault("source-permission");if(status==429)throw new Fault("quota");if(status<200||status>=300)throw new Fault("source-api");try(InputStream in=c.getInputStream()){ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1){if(out.size()+n>TrainingSourceProtocol.MAX_BYTES)throw new Fault("source-limit");out.write(b,0,n);}return new JSONObject(new String(out.toByteArray(),StandardCharsets.UTF_8));}}finally{c.disconnect();}
    }
    private JSONObject verify(BengerGoogleAuthPlugin a,BengerGoogleAuthPlugin.SheetLease lease,TrainingSourceProtocol p)throws Exception{JSONObject file=get(a,lease,p,"https://www.googleapis.com/drive/v3/files/"+p.SOURCE_ID+"?fields=id,name,mimeType,trashed,version");p.file(file);return file;}
    private void bindSelected(BengerGoogleAuthPlugin a,BengerGoogleAuthPlugin.SheetLease lease,String id,PickerFlow flow)throws Exception{
        TrainingSourceProtocol p=new TrainingSourceProtocol(id);
        String raw=getContext().getSharedPreferences("benger-google-sheets-v1",Context.MODE_PRIVATE).getString(RecipeSourceProtocol.account(lease.account),null);
        if(raw!=null&&id.equals(new JSONObject(raw).optString("spreadsheetId")))throw new Fault("training-source-kind");
        JSONObject f=verify(a,lease,p);String name=f.getString("name");if(name.isEmpty()||name.length()>200)throw new Fault("source-invalid");JSONObject first=get(a,lease,p,p.endpoint());p.columns=p.readColumns(first);if(p.columns>14)first=get(a,lease,p,p.endpoint());p.metadata(first);
        if(!a.leaseCurrent(lease)||flow.done.get()||flow.expired()||picker!=flow)throw new Fault("authorization-required");
        JSONObject binding=new JSONObject().put("id",id).put("name",name).put("revision",UUID.randomUUID().toString()).put("columns",p.columns);
        if(!prefs().edit().putString(RecipeSourceProtocol.account(lease.account),binding.toString()).commit())throw new Fault("source-storage");
    }
    @PluginMethod public void getStatus(PluginCall call){getActivity().runOnUiThread(()->{try{call.resolve(status());}catch(Exception ignored){reject(call,"source-invalid");}});}
    @PluginMethod public void unlinkSource(PluginCall call){getActivity().runOnUiThread(()->{if(!busy.compareAndSet(false,true)){reject(call,"busy");return;}try{BengerGoogleAuthPlugin.SheetLease lease=auth().sheetLease();if(lease==null)throw new Fault("authorization-required");if(!prefs().edit().remove(RecipeSourceProtocol.account(lease.account)).commit())throw new Fault("source-storage");call.resolve(status());}catch(Fault f){reject(call,f.code);}catch(Exception e){reject(call,"source-storage");}finally{busy.set(false);}});}
    private JSObject readResult(BengerGoogleAuthPlugin a,BengerGoogleAuthPlugin.SheetLease lease,JSONObject binding,TrainingSourceProtocol p,String proof,JSONObject data)throws Exception{
        if(!binding.toString().equals(saved(lease).toString()))throw new Fault("source-changing");if(!a.leaseCurrent(lease)||destroyed)throw new Fault("authorization-required");binding.put("lastCheck",System.currentTimeMillis()).put("columns",p.columns);if(!prefs().edit().putString(RecipeSourceProtocol.account(lease.account),binding.toString()).commit())throw new Fault("source-storage");JSObject out=status();out.put("unchanged",data==null);if(proof!=null)out.put("fingerprint",proof);if(data!=null)out.put("data",data);return out;
    }
    @PluginMethod public void readPublications(PluginCall call){work(call,(a,lease)->{
        JSONObject binding=saved(lease);if(binding==null)throw new Fault("source-unlinked");TrainingSourceProtocol p=new TrainingSourceProtocol(binding.getString("id"));p.columns=binding.optInt("columns",14);TrainingSourceProtocol.columnName(p.columns);
        String supplied=call.getString("fingerprint");if(supplied!=null&&!supplied.matches("[a-f0-9]{64}"))throw new Fault("source-invalid");
        String proof=p.revisionProof(verify(a,lease,p));
        // Drive version is server-owned and changes for file edits, including payload-only edits.
        // An absent version never permits an unchanged response.
        if(proof!=null&&proof.equals(supplied)){
            if(!proof.equals(p.revisionProof(verify(a,lease,p))))throw new Fault("source-changing");return readResult(a,lease,binding,p,proof,null);
        }
        JSONObject first=get(a,lease,p,p.endpoint());int columns=p.readColumns(first);if(columns!=p.columns){p.columns=columns;first=get(a,lease,p,p.endpoint());}JSONArray rows=p.metadata(first);java.util.List<Integer> ready=TrainingSourceProtocol.readyRows(rows);
        int totalBytes=0;for(int i=0;i<ready.size();i+=25){java.util.List<Integer> batch=ready.subList(i,Math.min(ready.size(),i+25));JSONObject payload=get(a,lease,p,p.payloadEndpoint(batch));totalBytes+=payload.toString().getBytes(StandardCharsets.UTF_8).length;if(totalBytes>8*1024*1024)throw new Fault("source-limit");p.payload(rows,payload,new java.util.HashSet<>(batch));}
        JSONObject second=get(a,lease,p,p.endpoint());p.assertUnchanged(first,second);
        if(proof!=null&&!proof.equals(p.revisionProof(verify(a,lease,p))))throw new Fault("source-changing");return readResult(a,lease,binding,p,proof,p.materialize(rows));
    });}
    private String pickerHtml() throws IOException {
        try(InputStream in=getContext().getAssets().open("google-training-picker.html")){ByteArrayOutputStream bytes=new ByteArrayOutputStream();byte[] b=new byte[4096];int n;while((n=in.read(b))!=-1){if(bytes.size()+n>32768)throw new IOException();bytes.write(b,0,n);}return new String(bytes.toByteArray(),StandardCharsets.UTF_8);}
    }
    private void finishPicker(PickerFlow flow,JSObject result,String code){getActivity().runOnUiThread(()->{
        if(!flow.done.compareAndSet(false,true))return;
        if(flow.timeout!=null)flow.timeout.cancel(false);
        if(flow.server!=null)flow.server.close();
        flow.lease=null;if(picker==flow)picker=null;busy.set(false);
        if(!destroyed){if(code==null)flow.call.resolve(result);else reject(flow.call,code);}
    });}
    private JSObject cancelled(){JSObject value=new JSObject();value.put("cancelled",true);return value;}
    @PluginMethod public void pickSource(PluginCall call){getActivity().runOnUiThread(()->{
        if(!pickerConfigured()){reject(call,"picker-configuration");return;}
        if(destroyed||BengerGoogleSheetsPlugin.busy()||!busy.compareAndSet(false,true)){reject(call,"busy");return;}
        PickerFlow flow=null;
        try{
            BengerGoogleAuthPlugin a=auth();BengerGoogleAuthPlugin.SheetLease lease=a.sheetLease();
            if(lease==null)throw new Fault("authorization-required");if(!online())throw new Fault("offline");
            flow=new PickerFlow(call,lease);final PickerFlow active=flow;picker=flow;
            flow.server=new BrowserPickerSession(BrowserPickerSession.PORT,pickerHtml(),()->{
                if(active.done.get()||active.expired()||picker!=active||!a.leaseCurrent(lease))throw new IOException();
                return new JSONObject().put("appId",BuildConfig.BENGER_PICKER_APP_ID).put("apiKey",BuildConfig.BENGER_PICKER_API_KEY).put("token",lease.bearer).toString();
            });
            Intent browser=new Intent(Intent.ACTION_VIEW,Uri.parse(flow.server.pageUrl())).addCategory(Intent.CATEGORY_BROWSABLE);
            Intent chrome=new Intent(browser).setPackage("com.android.chrome");
            if(chrome.resolveActivity(getContext().getPackageManager())!=null)browser=chrome;
            else if(browser.resolveActivity(getContext().getPackageManager())==null)throw new Fault("picker-browser-unavailable");
            flow.timeout=timeouts.schedule(()->finishPicker(active,null,"picker-session-ended"),BrowserPickerSession.TTL_MS,TimeUnit.MILLISECONDS);
            executor.execute(()->{active.server.serve();if(!active.server.hasDeliveredConfig()&&!active.done.get())finishPicker(active,null,"picker-session-ended");});
            getActivity().startActivity(browser);
        }catch(java.net.BindException e){if(flow!=null)finishPicker(flow,null,"picker-port-busy");else{busy.set(false);reject(call,"picker-port-busy");}}
        catch(Fault f){if(flow!=null)finishPicker(flow,null,f.code);else{busy.set(false);reject(call,f.code);}}
        catch(Exception ignored){if(flow!=null)finishPicker(flow,null,"picker-browser-unavailable");else{busy.set(false);reject(call,"picker-browser-unavailable");}}
    });}
    @Override protected void handleOnNewIntent(Intent intent){
        super.handleOnNewIntent(intent);PickerFlow flow=picker;Uri uri=intent==null?null:intent.getData();
        if(flow==null||flow.done.get()||uri==null||!Intent.ACTION_VIEW.equals(intent.getAction())||!"benger".equals(uri.getScheme())||!"training-picker-return".equals(uri.getHost())||uri.toString().length()>2048||uri.getPathSegments().size()!=1)return;
        BrowserPickerReturn value;
        try{value=BrowserPickerReturn.parseTraining(uri.toString(),flow.server.nonce());}catch(Exception ignored){finishPicker(flow,null,"source-invalid");return;}
        if(value==null)return;
        if(flow.expired()){finishPicker(flow,null,"picker-session-ended");return;}
        if("cancelled".equals(value.type)){finishPicker(flow,cancelled(),null);return;}
        if("error".equals(value.type)){finishPicker(flow,null,"picker-unavailable");return;}
        if(!flow.server.hasDeliveredConfig()){finishPicker(flow,null,"picker-session-ended");return;}
        if(!flow.processing.compareAndSet(false,true))return;
        executor.execute(()->{try{BengerGoogleAuthPlugin a=auth();BengerGoogleAuthPlugin.SheetLease lease=flow.lease;if(flow.done.get()||flow.expired()||lease==null||!a.leaseCurrent(lease))throw new Fault("authorization-required");if(flow.done.get()||flow.expired()||picker!=flow||!a.leaseCurrent(lease))throw new Fault("authorization-required");bindSelected(a,lease,value.id,flow);finishPicker(flow,status(),null);}catch(Fault f){finishPicker(flow,null,f.code);}catch(TrainingSourceProtocol.Invalid e){finishPicker(flow,null,e.code);}catch(Exception ignored){finishPicker(flow,null,"source-invalid");}});
    }
    @Override protected void handleOnPause(){super.handleOnPause();PickerFlow flow=picker;if(flow!=null)flow.paused=true;}
    @Override protected void handleOnResume(){super.handleOnResume();PickerFlow flow=picker;if(flow!=null&&flow.paused)getBridge().getWebView().postDelayed(()->{if(picker==flow&&!flow.done.get()&&!flow.processing.get())finishPicker(flow,cancelled(),null);},500);}
    @Override protected void handleOnDestroy(){destroyed=true;PickerFlow flow=picker;if(flow!=null)finishPicker(flow,null,"picker-session-ended");timeouts.shutdownNow();executor.shutdown();super.handleOnDestroy();}
}
