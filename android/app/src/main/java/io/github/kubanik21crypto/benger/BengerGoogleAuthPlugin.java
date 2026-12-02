package io.github.kubanik21crypto.benger;

import android.accounts.Account;
import android.accounts.AccountManager;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.os.Bundle;
import android.os.SystemClock;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationClient;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.auth.api.identity.RevokeAccessRequest;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.CommonStatusCodes;
import com.google.android.gms.common.api.Scope;
import java.util.Collections;

/** Optional OAuth only: no Sheets/Drive data requests and no token method exposed to JS. */
@CapacitorPlugin(name="BengerGoogleAuth")
public final class BengerGoogleAuthPlugin extends Plugin {
    private final GoogleAuthSession session = new GoogleAuthSession();
    private final GoogleAuthRecovery recovery = new GoogleAuthRecovery();
    private boolean interactive;
    private boolean storageFailed;
    private android.content.SharedPreferences recoveryPrefs() { return getContext().getSharedPreferences("benger-google-recovery-v1",Context.MODE_PRIVATE); }
    private boolean saveRecovery() {
        boolean ok=recoveryPrefs().edit().clear().putInt("version",1).putString("account",recovery.account).putBoolean("allowed",recovery.allowed).putBoolean("interaction",recovery.interaction).putBoolean("revokePending",recovery.revokePending).putInt("failures",recovery.failures).putLong("nextAttempt",recovery.nextAttempt).commit();
        if(!ok){storageFailed=true;recovery.allowed=false;}
        return ok;
    }
    private void changed() { if(!destroyed)notifyListeners("authorizationChanged",snapshot(null)); }

    private ActivityResultLauncher<Intent> picker;
    private ActivityResultLauncher<IntentSenderRequest> resolution;
    private PluginCall pending;
    private Account selected;
    private long requestGeneration;
    private boolean revoking;
    private volatile boolean destroyed;
    private boolean pickerOutstanding;
    private boolean resolutionOutstanding;

    @Override public void load() {
        getActivity().runOnUiThread(() -> {
            if (destroyed) return;
            try {
                android.content.SharedPreferences p=recoveryPrefs();
                String name=p.getString("account",null);
                if(p.getInt("version",0)==1 && name!=null && !name.isEmpty() && name.length()<=320){
                    recovery.account=name;recovery.allowed=p.getBoolean("allowed",false);recovery.interaction=p.getBoolean("interaction",false);recovery.revokePending=p.getBoolean("revokePending",false);
                    recovery.failures=Math.max(0,Math.min(16,p.getInt("failures",0)));recovery.nextAttempt=Math.max(0,Math.min(System.currentTimeMillis()+1800000,p.getLong("nextAttempt",0)));
                    if(recovery.revokePending)session.disconnect(name);
                }
            } catch(Exception ignored){storageFailed=true;recovery.allowed=false;}
            // Registry overload without LifecycleOwner supports Capacitor lazy plugin loading.
            picker = getActivity().getActivityResultRegistry().register("benger-google-account", new ActivityResultContracts.StartActivityForResult(), result -> {
                pickerOutstanding = false;
                if (pending == null || destroyed) return;
                if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) { finish("cancelled"); return; }
                String name = result.getData().getStringExtra(AccountManager.KEY_ACCOUNT_NAME);
                String type = result.getData().getStringExtra(AccountManager.KEY_ACCOUNT_TYPE);
                if (name == null || name.isEmpty() || !"com.google".equals(type)) { finish("permission-denied"); return; }
                selected = new Account(name, type);
                authorize(requestGeneration);
            });
            resolution = getActivity().getActivityResultRegistry().register("benger-google-consent", new ActivityResultContracts.StartIntentSenderForResult(), result -> {
                resolutionOutstanding = false;
                if (pending == null || destroyed) return;
                if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) { finish("cancelled"); return; }
                try { authorized(client().getAuthorizationResultFromIntent(result.getData()), requestGeneration); }
                catch (Exception error) { finish(errorCode(error)); }
            });
        });
    }
    private AuthorizationClient client() { return Identity.getAuthorizationClient(getActivity()); }
    private boolean online() {
        try {
            ConnectivityManager manager = (ConnectivityManager)getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
            NetworkCapabilities capabilities = manager.getNetworkCapabilities(manager.getActiveNetwork());
            return capabilities != null && capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                && capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
        } catch (Exception ignored) { return false; }
    }
    private boolean servicesAvailable() { return GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(getContext()) == 0; }
    private JSObject snapshot(String override) {
        long now = SystemClock.elapsedRealtime();
        String state = session.state(now);
        if (storageFailed) state = "recovery-storage-error";
        else if (override != null) state = override;
        else if (!BuildConfig.BENGER_GOOGLE_AUTH_ENABLED) state = "configuration-required";
        else if (recovery.revokePending || session.pendingRevocation() != null) state = "revoke-pending";
        else if (pending != null || pickerOutstanding || resolutionOutstanding) state = "authorizing";
        else if (!servicesAvailable()) state = "services-unavailable";
        else if (!online()) state = "offline";
        JSObject out = new JSObject();
        out.put("status", state);
        out.put("configured", BuildConfig.BENGER_GOOGLE_AUTH_ENABLED);
        out.put("connected", session.connected(now));
        out.put("account", session.account()!=null?session.account():recovery.account);
        out.put("revocationPending", session.pendingRevocation() != null);
        out.put("sessionExpiresAt", session.remaining(now) > 0 ? System.currentTimeMillis() + session.remaining(now) : 0);
        out.put("scope", GoogleAuthSession.SCOPE);
        out.put("recoveryEnabled",recovery.allowed && !recovery.revokePending && !storageFailed);
        out.put("interactionRequired",recovery.interaction);
        out.put("recoveryAfter",recovery.nextAttempt);
        return out;
    }
    private void finish(String reason) {
        PluginCall call = pending;
        session.fail(requestGeneration, reason);
        if(!interactive && recovery.allowed){recovery.failed(System.currentTimeMillis(), !"offline".equals(reason) && !"busy".equals(reason) && !"temporarily-unavailable".equals(reason));saveRecovery();}
        pending = null;
        selected = null;
        if (call != null) call.resolve(snapshot(reason));
        changed();
    }
    private String errorCode(Exception error) {
        if (!online()) return "offline";
        if (error instanceof ApiException) {
            int code = ((ApiException)error).getStatusCode();
            if(code==CommonStatusCodes.INTERNAL_ERROR || code==CommonStatusCodes.INTERRUPTED)return "temporarily-unavailable";
            if (code == CommonStatusCodes.CANCELED) return "cancelled";
            if (code == CommonStatusCodes.NETWORK_ERROR || code == CommonStatusCodes.TIMEOUT) return "offline";
            if (code == CommonStatusCodes.DEVELOPER_ERROR) return "configuration-required";
            if (code == 12501) return "cancelled";
            if (code == 12500 || code == 10) return "configuration-required";
        }
        // Never forward SDK exception text, intent contents or AuthorizationResult to JS/logs.
        return "authorization-required";
    }
    private void authorize(long generation) {
        if (pending == null || selected == null || !session.isCurrent(generation)) return;
        if (!online()) { finish("offline"); return; }
        try {
            AuthorizationRequest request = AuthorizationRequest.builder()
                .setRequestedScopes(Collections.singletonList(new Scope(GoogleAuthSession.SCOPE)))
                .setAccount(selected).setOptOutIncludingGrantedScopes(true).build();
            client().authorize(request)
                .addOnSuccessListener(result -> {
                    if (destroyed || pending == null || !session.isCurrent(generation)) return;
                    if (result.hasResolution()) {
                        if(!interactive){finish("authorization-required");return;}
                        if (result.getPendingIntent() == null || resolution == null) { finish("authorization-required"); return; }
                        try { resolutionOutstanding = true; resolution.launch(new IntentSenderRequest.Builder(result.getPendingIntent().getIntentSender()).build()); }
                        catch (Exception ignored) { resolutionOutstanding = false; finish("authorization-required"); }
                    } else authorized(result, generation);
                })
                .addOnFailureListener(error -> { if (!destroyed && pending != null && session.isCurrent(generation)) finish(errorCode(error)); })
                .addOnCanceledListener(() -> { if (!destroyed && pending != null && session.isCurrent(generation)) finish("cancelled"); });
        } catch (Exception error) { finish(errorCode(error)); }
    }
    private void authorized(AuthorizationResult result, long generation) {
        if (pending == null || selected == null || !session.isCurrent(generation)) return;
        try {
            if (result.getGrantedScopes() == null || result.getGrantedScopes().size() != 1 || !result.getGrantedScopes().contains(GoogleAuthSession.SCOPE)) { finish("permission-denied"); return; }
            // Identity hint only; no legacy GoogleSignIn client/login and no extra identity scopes.
            com.google.android.gms.auth.api.signin.GoogleSignInAccount hint = result.toGoogleSignInAccount();
            if (hint != null && hint.getEmail() != null && !selected.name.equalsIgnoreCase(hint.getEmail())) { finish("account-mismatch"); return; }
            long ttl = GoogleAuthSession.MAX_SESSION_MS;
            Bundle params = result.getTokenResponseParams();
            if (params != null && params.get("expires_in") != null) {
                try { ttl = Math.min(ttl, Math.multiplyExact(Long.parseLong(String.valueOf(params.get("expires_in"))), 1000L)); }
                catch (Exception ignored) { ttl = GoogleAuthSession.MAX_SESSION_MS; }
            }
            if (!session.grant(generation, selected.name, result.getAccessToken(), true, SystemClock.elapsedRealtime(), ttl)) { finish("permission-denied"); return; }
            recovery.granted(selected.name);
            recovery.nextAttempt=System.currentTimeMillis()+60000;
            if(!saveRecovery()){finish("recovery-storage-error");return;}
            PluginCall call = pending;
            pending = null;
            selected = null;
            call.resolve(snapshot(null));
            changed();
        } catch (Exception ignored) { finish("authorization-required"); }
    }
    @PluginMethod public void getStatus(PluginCall call) { getActivity().runOnUiThread(() -> call.resolve(snapshot(null))); }
    @PluginMethod public void connect(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (storageFailed) { call.resolve(snapshot("recovery-storage-error")); return; }
            if (!BuildConfig.BENGER_GOOGLE_AUTH_ENABLED) { call.resolve(snapshot("configuration-required")); return; }
            if (BengerGoogleSheetsPlugin.busy() || pending != null || revoking || pickerOutstanding || resolutionOutstanding) { call.resolve(snapshot("busy")); return; }
            if (session.pendingRevocation() != null) { call.resolve(snapshot("revoke-pending")); return; }
            if (!online()) { call.resolve(snapshot("offline")); return; }
            if (!servicesAvailable()) { call.resolve(snapshot("services-unavailable")); return; }
            recovery.disable(false); // Durable fence before an explicit account switch, even if cancelled.
            if(!saveRecovery()){call.resolve(snapshot("recovery-storage-error"));return;}
            interactive=true;
            pending = call;
            requestGeneration = session.begin(); // Switching/cancelling never silently restores previous credentials.
            try {
                if (picker == null) { finish("authorization-required"); return; }
                pickerOutstanding = true;
                picker.launch(AccountManager.newChooseAccountIntent(null, null, new String[]{"com.google"}, null, null, null, null));
            } catch (Exception ignored) { pickerOutstanding = false; finish("authorization-required"); }
        });
    }
    @PluginMethod public void disconnect(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (BengerGoogleSheetsPlugin.busy() || revoking || pending != null || pickerOutstanding || resolutionOutstanding) { call.resolve(snapshot("busy")); return; }
            String selectedName = selected == null ? recovery.account : selected.name;
            recovery.disable(true);
            saveRecovery(); // A failed fence remains visible; never silently claims durable disconnect.
            PluginCall old = pending;
            pending = null;
            selected = null;
            session.disconnect(selectedName); changed(); // Local token is discarded BEFORE any network operation.
            if (old != null) old.resolve(snapshot("cancelled"));
            String account = session.pendingRevocation();
            if (account == null) { call.resolve(snapshot("disconnected")); return; }
            if (!BuildConfig.BENGER_GOOGLE_AUTH_ENABLED || !online()) { call.resolve(snapshot("revoke-pending")); return; }
            revoking = true;
            try {
                client().revokeAccess(RevokeAccessRequest.builder().setAccount(new Account(account,"com.google"))
                    .setScopes(Collections.singletonList(new Scope(GoogleAuthSession.SCOPE))).build())
                    .addOnSuccessListener(result -> {
                        revoking = false;
                        if (destroyed) return;
                        session.revoked(account);
                        recovery.revokePending=false;recovery.account=null;saveRecovery();changed();
                        call.resolve(snapshot("disconnected"));
                    })
                    .addOnFailureListener(error -> { revoking = false; if (!destroyed) call.resolve(snapshot("revoke-pending")); })
                    .addOnCanceledListener(() -> { revoking = false; if (!destroyed) call.resolve(snapshot("revoke-pending")); });
            } catch (Exception ignored) { revoking = false; call.resolve(snapshot("revoke-pending")); }
        });
    }
    @PluginMethod public void recover(PluginCall call) { recover(call,false); }
    @PluginMethod public void reconnect(PluginCall call) { recover(call,true); }
    private void recover(PluginCall call,boolean userAction) {
        getActivity().runOnUiThread(()->{
            if(!BuildConfig.BENGER_GOOGLE_AUTH_ENABLED){call.resolve(snapshot("configuration-required"));return;}
            if(storageFailed){call.resolve(snapshot("recovery-storage-error"));return;}
            if(pending!=null || revoking || pickerOutstanding || resolutionOutstanding || BengerGoogleSheetsPlugin.busy()){call.resolve(snapshot("busy"));return;}
            if(recovery.revokePending || session.pendingRevocation()!=null){call.resolve(snapshot("revoke-pending"));return;}
            if(session.connected(SystemClock.elapsedRealtime())){call.resolve(snapshot(null));return;}
            if(userAction && recovery.account==null){connect(call);return;}
            if(!userAction && !recovery.canRecover(System.currentTimeMillis())){call.resolve(snapshot(recovery.interaction?"authorization-required":null));return;}
            if(!online()){call.resolve(snapshot("offline"));return;}
            if(!servicesAvailable()){call.resolve(snapshot("services-unavailable"));return;}
            if(recovery.account==null){call.resolve(snapshot("disconnected"));return;}
            recovery.attempt(System.currentTimeMillis());if(!saveRecovery()){call.resolve(snapshot("recovery-storage-error"));return;}
            interactive=userAction;selected=new Account(recovery.account,"com.google");pending=call;requestGeneration=session.begin();long generation=requestGeneration;authorize(generation);
            if(!userAction)new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(()->{if(!destroyed&&pending!=null&&session.isCurrent(generation)&&!interactive)finish("temporarily-unavailable");},30000);
        });
    }
    static final class SheetLease {
        final String account;
        final String bearer;
        final long generation;
        SheetLease(String account,String bearer,long generation){this.account=account;this.bearer=bearer;this.generation=generation;}
    }
    SheetLease sheetLease() {
        long now=SystemClock.elapsedRealtime();
        if(!BuildConfig.BENGER_GOOGLE_AUTH_ENABLED||storageFailed||destroyed||pending!=null||revoking||!session.connected(now))return null;
        return new SheetLease(session.account(),session.nativeToken(now),session.generation());
    }
    boolean leaseCurrent(SheetLease lease){return !storageFailed&&!destroyed&&lease!=null&&session.isCurrent(lease.generation)&&session.connected(SystemClock.elapsedRealtime())&&lease.account.equals(session.account());}
    void invalidateSheetToken(SheetLease lease){
        if(leaseCurrent(lease)){
            session.invalidateToken(); changed();
            try{client().clearToken(com.google.android.gms.auth.api.identity.ClearTokenRequest.builder().setToken(lease.bearer).build()).addOnFailureListener(ignored->{});}catch(Exception ignored){}
        }
    }
    @Override protected void handleOnDestroy() {
        destroyed = true;
        session.destroy();
        pending = null;
        selected = null;
        if (picker != null) picker.unregister();
        if (resolution != null) resolution.unregister();
        super.handleOnDestroy();
    }
}
