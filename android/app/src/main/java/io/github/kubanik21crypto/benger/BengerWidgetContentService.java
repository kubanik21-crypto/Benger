package io.github.kubanik21crypto.benger;

import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

/** Launcher-only scrollable presentation of the existing private widget cache; no network or writes. */
public class BengerWidgetContentService extends RemoteViewsService {
    @Override public RemoteViewsFactory onGetViewFactory(Intent intent){
        final int id=intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,AppWidgetManager.INVALID_APPWIDGET_ID);
        return new RemoteViewsFactory(){
            private RemoteViews current;
            public void onCreate(){}
            public void onDataSetChanged(){current=BengerTodayWidget.content(BengerWidgetContentService.this,id);}
            public void onDestroy(){current=null;}
            public int getCount(){return 1;}
            public RemoteViews getViewAt(int position){return position==0?(current!=null?current:BengerTodayWidget.content(BengerWidgetContentService.this,id)):null;}
            public RemoteViews getLoadingView(){return null;}
            public int getViewTypeCount(){return 2;}
            public long getItemId(int position){return 0;}
            public boolean hasStableIds(){return true;}
        };
    }
}
