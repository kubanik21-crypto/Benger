package io.github.kubanik21crypto.benger;

import android.content.Context;
import android.content.res.Configuration;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.BaseAdapter;
import android.widget.ListView;
import android.widget.TextView;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import static org.junit.Assert.*;

/** Synthetic rendering only: never alters preferences, cache, database or launcher bindings. */
@RunWith(AndroidJUnit4.class)
public class WidgetLayoutTest {
    private static String snapshot(boolean match,boolean longLabel)throws Exception{
        SimpleDateFormat f=new SimpleDateFormat("yyyy-MM-dd",Locale.ROOT);Calendar day=Calendar.getInstance();JSONArray days=new JSONArray();
        for(int i=0;i<8;i++){JSONObject row=new JSONObject().put("date",f.format(day.getTime())).put("kcal",2350).put("goalKcal",2600)
            .put("training","18:30 · Trening siłowy i Mobility — pełna nazwa bez obcinania informacji. "+"Ćwiczenie rehabilitacyjne. Ćwiczenie rehabilitacyjne. Ćwiczenie rehabilitacyjne. Ćwiczenie rehabilitacyjne.");
            if(match&&i==0){Calendar monday=(Calendar)day.clone();monday.add(Calendar.DATE,-((monday.get(Calendar.DAY_OF_WEEK)+5)%7));String start=f.format(monday.getTime());JSONArray week=new JSONArray();for(int j=0;j<7;j++){week.put(new JSONObject().put("date",f.format(monday.getTime())).put("us",0).put("them",0).put("status","unknown").put("reasons",new JSONArray()));monday.add(Calendar.DATE,1);}row.put("match",new JSONObject().put("start",start).put("us",0).put("them",0).put("level",0).put("provisional",true).put("days",week));}
            if(!longLabel)row.put("training","Bieżnia · 25 min");
            days.put(row);day.add(Calendar.DATE,1);
        }
        return new JSONObject().put("version",1).put("generatedAt",System.currentTimeMillis()).put("days",days).toString();
    }
    @Test public void compactWideTallAndLargeFontsKeepContentAndButtons()throws Exception{
        final String plain=snapshot(false,true),basketball=snapshot(true,true),shortPlain=snapshot(false,false),shortMatch=snapshot(true,false);
        InstrumentationRegistry.getInstrumentation().runOnMainSync(()->{
            Context base=InstrumentationRegistry.getInstrumentation().getTargetContext();
            for(int[] size:new int[][]{{280,146},{350,146},{420,146},{250,110},{320,220},{420,420}})
            for(float scale:new float[]{1f,1.15f,1.3f,2f})for(boolean match:new boolean[]{false,true})for(boolean longLabel:new boolean[]{false,true}){
                Configuration config=new Configuration(base.getResources().getConfiguration());config.fontScale=scale;Context c=base.createConfigurationContext(config);
                ViewGroup host=(ViewGroup)LayoutInflater.from(c).inflate(R.layout.benger_widget_host,null);
                ListView list=host.findViewById(R.id.widget_content);
                final View body=BengerTodayWidget.content(c,size[0],size[1],scale,longLabel?(match?basketball:plain):(match?shortMatch:shortPlain),new Date(),null).apply(c,list);
                list.setAdapter(new BaseAdapter(){public int getCount(){return 1;}public Object getItem(int i){return body;}public long getItemId(int i){return 0;}public View getView(int i,View old,ViewGroup parent){body.setLayoutParams(new android.widget.AbsListView.LayoutParams(-1,-2));return body;}});
                float density=c.getResources().getDisplayMetrics().density;int width=Math.round(size[0]*density),height=Math.round(size[1]*density);
                host.measure(View.MeasureSpec.makeMeasureSpec(width,View.MeasureSpec.EXACTLY),View.MeasureSpec.makeMeasureSpec(height,View.MeasureSpec.EXACTLY));host.layout(0,0,width,height);
                assertTrue("scroll viewport",list.getHeight()>0);
                assertTrue("card fits allocated height",host.findViewById(R.id.widget_card).getHeight()<=height);
                assertTrue("no empty viewport below short content",list.getHeight()<=body.getHeight()+1);
                for(int id:new int[]{R.id.widget_meal,R.id.widget_weight,R.id.widget_play,R.id.widget_refresh}){View button=host.findViewById(id);assertTrue(button.getWidth()>0);assertTrue(button.getRight()<=host.findViewById(R.id.widget_actions).getWidth());assertTrue(host.findViewById(R.id.widget_actions).getBottom()<=height);}
                for(int id:new int[]{R.id.widget_header,R.id.widget_updated,R.id.widget_kcal,R.id.widget_goal,R.id.widget_training}){
                    TextView text=body.findViewById(id);assertEquals(View.VISIBLE,text.getVisibility());assertNull(text.getEllipsize());assertTrue(text.getHeight()>0);assertNotNull(text.getLayout());for(int line=0;line<text.getLayout().getLineCount();line++)assertEquals(0,text.getLayout().getEllipsisCount(line));
                }
                assertEquals(match?View.VISIBLE:View.GONE,body.findViewById(R.id.widget_match_panel).getVisibility());
                if(match){assertTrue(body.findViewById(R.id.widget_court).getHeight()<=Math.round(80*density));assertEquals(View.VISIBLE,body.findViewById(R.id.widget_match_caption).getVisibility());}
                if(body.getHeight()>list.getHeight()){assertTrue("overflow is scrollable",list.canScrollVertically(1));for(int step=0;step<100&&list.canScrollVertically(1);step++)list.scrollListBy(list.getHeight());assertFalse("last information is reachable",list.canScrollVertically(1));}
            }
        });
    }
}
