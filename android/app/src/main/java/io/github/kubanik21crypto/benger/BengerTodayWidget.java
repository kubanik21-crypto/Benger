package io.github.kubanik21crypto.benger;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/** Derived, private cache only. IndexedDB remains the source of truth. */
public class BengerTodayWidget extends AppWidgetProvider {
    static final String ACTION="io.github.kubanik21crypto.benger.WIDGET";
    static final String EXTRA="widgetAction";
    static final String PREF="today-widget";
    static boolean allowed(String a){return "open".equals(a)||"refresh".equals(a)||"meal".equals(a)||"weight".equals(a)||"training".equals(a)||"match".equals(a);}
    static String dayTitle(Date date){Locale pl=new Locale("pl","PL");String weekday=new SimpleDateFormat("EEEE",pl).format(date);return new SimpleDateFormat("dd.MM.yyyy",pl).format(date)+" "+weekday.substring(0,1).toUpperCase(pl)+weekday.substring(1);}
    static String today(){return new SimpleDateFormat("yyyy-MM-dd",Locale.ROOT).format(new Date());}
    static int count(Context c){return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c,BengerTodayWidget.class)).length;}
    static String cached(Context c){return c.getSharedPreferences(PREF,Context.MODE_PRIVATE).getString("snapshot","");}
    static JSONObject validate(String raw)throws Exception{
        if(raw==null||raw.length()>64000)throw new IllegalArgumentException();
        JSONObject root=new JSONObject(raw);
        if(root.length()!=3||!(root.get("version") instanceof Number)||root.getDouble("version")!=1||!number(root.get("generatedAt"))||root.getDouble("generatedAt")<=0)throw new IllegalArgumentException();
        JSONArray days=root.getJSONArray("days");if(days.length()!=8)throw new IllegalArgumentException();
        SimpleDateFormat format=new SimpleDateFormat("yyyy-MM-dd",Locale.ROOT);format.setLenient(false);
        Calendar expected=Calendar.getInstance();
        for(int i=0;i<8;i++){
            JSONObject row=days.getJSONObject(i);String date=row.getString("date");Date parsed=format.parse(date);
            if((row.length()!=4&&row.length()!=5)||date.length()!=10||!date.equals(format.format(parsed)))throw new IllegalArgumentException();
            if(i==0)expected.setTime(parsed);else {expected.add(Calendar.DATE,1);if(!date.equals(format.format(expected.getTime())))throw new IllegalArgumentException();}
            if(!number(row.get("kcal"))||!row.has("goalKcal")||!row.isNull("goalKcal")&&(!number(row.get("goalKcal"))||row.getDouble("goalKcal")<=0))throw new IllegalArgumentException();
            if(row.has("match"))validateMatch(row.getJSONObject("match"),date);
            else if(row.length()!=4)throw new IllegalArgumentException();
            Object label=row.get("training");if(!(label instanceof String)||((String)label).trim().isEmpty()||((String)label).length()>240)throw new IllegalArgumentException();
        }
        return root;
    }
    static void validateMatch(JSONObject match,String date)throws Exception{
        if(match.length()!=6||!match.has("provisional")||!(match.get("provisional") instanceof Boolean))throw new IllegalArgumentException();
        String start=match.getString("start");SimpleDateFormat f=new SimpleDateFormat("yyyy-MM-dd",Locale.ROOT);f.setLenient(false);Date parsed=f.parse(start);Calendar day=Calendar.getInstance();day.setTime(parsed);
        if(start.length()!=10||!start.equals(f.format(parsed))||day.get(Calendar.DAY_OF_WEEK)!=Calendar.MONDAY)throw new IllegalArgumentException();
        int us=smallInt(match,"us",49),them=smallInt(match,"them",49);smallInt(match,"level",4);JSONArray rows=match.getJSONArray("days");if(rows.length()!=7)throw new IllegalArgumentException();int sumUs=0,sumThem=0;boolean contains=false;
        for(int i=0;i<7;i++){JSONObject row=rows.getJSONObject(i);String expected=f.format(day.getTime());if(row.length()!=5||!expected.equals(row.getString("date")))throw new IllegalArgumentException();if(date.equals(expected))contains=true;sumUs+=smallInt(row,"us",7);sumThem+=smallInt(row,"them",7);String state=row.getString("status");if(!java.util.Arrays.asList("win","loss","draw","future","unknown","pending","incomplete").contains(state))throw new IllegalArgumentException();JSONArray reasons=row.getJSONArray("reasons");if(reasons.length()>5)throw new IllegalArgumentException();for(int k=0;k<reasons.length();k++)if(!(reasons.get(k) instanceof String)||reasons.getString(k).length()>100)throw new IllegalArgumentException();day.add(Calendar.DATE,1);}
        if(!contains||sumUs!=us||sumThem!=them)throw new IllegalArgumentException();
    }
    static int smallInt(JSONObject row,String key,int max)throws Exception{Object value=row.get(key);if(!number(value)||((Number)value).doubleValue()!=Math.floor(((Number)value).doubleValue())||((Number)value).doubleValue()>max)throw new IllegalArgumentException();return ((Number)value).intValue();}
    static String dayMark(String state){switch(state){case "win":return "✓";case "loss":return "×";case "draw":return "=";case "incomplete":return "?";case "pending":return "·";default:return "—";}}
    static boolean number(Object n){return n instanceof Number&&Double.isFinite(((Number)n).doubleValue())&&((Number)n).doubleValue()>=0&&((Number)n).doubleValue()<=1e15;}
    static String kcal(double n){return String.format(new Locale("pl","PL"),"%,.0f",n);}
    static int progress(double n,double goal){return goal>0?(int)Math.round(Math.min(1,n/goal)*100):0;}
    static PendingIntent shortcut(Context c,String action){
        Intent i=new Intent(c,MainActivity.class).setAction(ACTION).putExtra(EXTRA,action).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c,action.hashCode(),i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    static final String PLAY="io.github.kubanik21crypto.benger.PLAY_SHOT";
    private static final java.util.concurrent.atomic.AtomicInteger shotGeneration=new java.util.concurrent.atomic.AtomicInteger();
    private static final java.util.concurrent.ThreadPoolExecutor shotWorker=new java.util.concurrent.ThreadPoolExecutor(0,1,1,java.util.concurrent.TimeUnit.SECONDS,new java.util.concurrent.ArrayBlockingQueue<>(16));
    static void playShot(Context context,Runnable finish){
        final Context c=context.getApplicationContext();final int token=shotGeneration.incrementAndGet();final long deadline=android.os.SystemClock.uptimeMillis()+3000;
        if(!ArenaShot.allowed(c)||count(c)==0||count(c)>4){try{updateAll(c);}finally{if(finish!=null)finish.run();}return;}
        try{shotWorker.execute(()->{try{for(int frame=0;frame<=12;frame++){if(token!=shotGeneration.get()||count(c)==0||android.os.SystemClock.uptimeMillis()>deadline)return;for(int id:AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c,BengerTodayWidget.class)))render(c,id,frame/12f);if(frame<12)Thread.sleep(125);}Thread.sleep(180);}catch(Exception ignored){}finally{try{if(token==shotGeneration.get())for(int id:AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c,BengerTodayWidget.class)))render(c,id);}finally{if(finish!=null)finish.run();}}});}catch(java.util.concurrent.RejectedExecutionException error){try{updateAll(c);}finally{if(finish!=null)finish.run();}}
    }
    static void updateAll(Context c){shotGeneration.incrementAndGet();shotFrames.clear();for(int id:AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c,BengerTodayWidget.class)))render(c,id);}
    static final java.util.concurrent.ConcurrentHashMap<Integer,Float> shotFrames=new java.util.concurrent.ConcurrentHashMap<>();
    static RemoteViews content(Context c,int id){
        Bundle options=AppWidgetManager.getInstance(c).getAppWidgetOptions(id);
        boolean portrait=c.getResources().getConfiguration().orientation!=android.content.res.Configuration.ORIENTATION_LANDSCAPE;
        int width=WidgetLayoutPolicy.width(options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH),options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH),portrait);
        int height=WidgetLayoutPolicy.height(options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT),options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT),portrait);
        return content(c,width,height,c.getResources().getConfiguration().fontScale,cached(c),new Date(),shotFrames.get(id));
    }
    static RemoteViews content(Context c,int width,int height,float scale,String raw,Date now,Float shot){
        RemoteViews v=new RemoteViews(c.getPackageName(),WidgetLayoutPolicy.columns(width,height,scale)?R.layout.benger_match_compact:R.layout.benger_today_widget);
        v.setTextViewText(R.id.widget_header,dayTitle(now));
        v.setViewVisibility(R.id.widget_match_panel,android.view.View.GONE);
        v.setTextViewText(R.id.widget_kcal,"Otwórz Bengera");v.setTextViewText(R.id.widget_goal,"Aby odświeżyć lokalne dane");v.setTextViewText(R.id.widget_training,"Sprawdź dzisiejszy trening");v.setTextViewText(R.id.widget_updated,"Dane wymagają odświeżenia");v.setProgressBar(R.id.widget_progress,100,0,false);
        try{
            JSONObject data=validate(raw);JSONArray days=data.getJSONArray("days");JSONObject row=null;
            for(int i=0;i<days.length();i++)if(new SimpleDateFormat("yyyy-MM-dd",Locale.ROOT).format(now).equals(days.getJSONObject(i).getString("date")))row=days.getJSONObject(i);
            if(row!=null){double eaten=row.getDouble("kcal");v.setTextViewText(R.id.widget_kcal,kcal(eaten)+" kcal");
                if(row.isNull("goalKcal"))v.setTextViewText(R.id.widget_goal,"Bez ustawionego celu");else {double goal=row.getDouble("goalKcal");v.setTextViewText(R.id.widget_goal,"Cel "+kcal(goal)+" · "+(eaten<=goal?"pozostało "+kcal(goal-eaten):"ponad cel "+kcal(eaten-goal))+" kcal");v.setProgressBar(R.id.widget_progress,100,progress(eaten,goal),false);}
                if(row.has("match")){
                    JSONObject match=row.getJSONObject("match");int level=match.getInt("level");v.setViewVisibility(R.id.widget_match_panel,android.view.View.VISIBLE);
                    v.setTextViewText(R.id.widget_score,"TY  "+match.getInt("us")+" : "+match.getInt("them")+"  RYWALE");
                    String[] levels={"Rozgrzewka","Trening","Pierwszy mecz","Wielka arena","Pełna hala"};int lead=match.getInt("us")-match.getInt("them");String momentum=lead>0?"Prowadzisz +"+lead:lead<0?"Rywale +"+(-lead):"Remis";v.setTextViewText(R.id.widget_match_caption,"Tydzień od "+match.getString("start").substring(8)+"."+match.getString("start").substring(5,7)+" · "+levels[level]+" "+(level+1)+"/5 · "+momentum);
                    JSONArray matchDays=match.getJSONArray("days");String[] labels={"P","W","Ś","C","P","S","N"};StringBuilder marks=new StringBuilder();StringBuilder description=new StringBuilder();
                    for(int i=0;i<7;i++){JSONObject d=matchDays.getJSONObject(i);if(i>0)marks.append("   ");marks.append(labels[i]).append(" ").append(dayMark(d.getString("status")));description.append(d.getString("date")).append(": ").append(d.getInt("us")).append(":").append(d.getInt("them"));JSONArray reasons=d.getJSONArray("reasons");for(int k=0;k<reasons.length();k++)description.append(", ").append(reasons.getString(k));description.append(". ");}
                    v.setTextViewText(R.id.widget_match_days,marks.toString());v.setContentDescription(R.id.widget_match_days,description.toString());
                    boolean dark=(c.getResources().getConfiguration().uiMode&android.content.res.Configuration.UI_MODE_NIGHT_MASK)==android.content.res.Configuration.UI_MODE_NIGHT_YES;
                    v.setImageViewBitmap(R.id.widget_court,shot==null?BasketballCourt.draw(c,level,dark,match.getInt("us"),match.getInt("them")):ArenaShot.frame(c,shot));v.setContentDescription(R.id.widget_court,"Koszykarskie boisko · "+levels[level]+" · poziom "+(level+1)+" z 5. Dzisiejszy wynik jest tymczasowy.");
                }
                v.setTextViewText(R.id.widget_training,row.getString("training"));v.setTextViewText(R.id.widget_updated,"Aktualizacja: "+new SimpleDateFormat("dd.MM HH:mm",new Locale("pl","PL")).format(new Date(data.getLong("generatedAt"))));
            }
        }catch(Exception ignored){/* Never replace invalid source data with invented totals. */}
        for(String action:new String[]{"open","training","match"})v.setOnClickFillInIntent(action.equals("open")?R.id.widget_header:action.equals("training")?R.id.widget_training:R.id.widget_match_panel,new Intent().putExtra(EXTRA,action));
        return v;
    }
    static void render(Context c,int id){render(c,id,null);}
    private static void render(Context c,int id,Float shot){
        if(shot==null)shotFrames.remove(id);else shotFrames.put(id,shot);
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.benger_widget_host);
        Intent adapter=new Intent(c,BengerWidgetContentService.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id)
            .setData(android.net.Uri.parse("benger-widget://content/"+id));
        v.setRemoteAdapter(R.id.widget_content,adapter);
        // Collection fill-in intents require a mutable template; component/action/package are fixed.
        Intent open=new Intent(c,MainActivity.class).setPackage(c.getPackageName()).setAction(ACTION)
            .setData(android.net.Uri.parse("benger-widget://action/"+id))
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int mutable=android.os.Build.VERSION.SDK_INT>=31?PendingIntent.FLAG_MUTABLE:0;
        v.setPendingIntentTemplate(R.id.widget_content,PendingIntent.getActivity(c,id,open,PendingIntent.FLAG_UPDATE_CURRENT|mutable));
        Intent play=new Intent(c,BengerTodayWidget.class).setAction(PLAY);v.setOnClickPendingIntent(R.id.widget_play,PendingIntent.getBroadcast(c,777,play,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));
        v.setOnClickPendingIntent(R.id.widget_refresh,shortcut(c,"refresh"));v.setOnClickPendingIntent(R.id.widget_meal,shortcut(c,"meal"));v.setOnClickPendingIntent(R.id.widget_weight,shortcut(c,"weight"));
        AppWidgetManager manager=AppWidgetManager.getInstance(c);manager.updateAppWidget(id,v);
        manager.notifyAppWidgetViewDataChanged(id,R.id.widget_content);
    }
    @Override public void onDeleted(Context c,int[] ids){for(int id:ids)shotFrames.remove(id);}
    @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){updateAll(c);}
    @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,Bundle b){updateAll(c);}
    @Override public void onDisabled(Context c){shotGeneration.incrementAndGet();shotFrames.clear();c.getSharedPreferences(PREF,Context.MODE_PRIVATE).edit().clear().apply();}
    @Override public void onReceive(Context c,Intent i){if(PLAY.equals(i.getAction())){final PendingResult pending=goAsync();playShot(c,pending::finish);return;}super.onReceive(c,i);String a=i.getAction();if(Intent.ACTION_DATE_CHANGED.equals(a)||Intent.ACTION_TIME_CHANGED.equals(a)||Intent.ACTION_TIMEZONE_CHANGED.equals(a))updateAll(c);}
}
