package io.github.kubanik21crypto.benger;

/** Launcher sizes are dp; font scaling must not be cancelled by shrinking text. */
final class WidgetLayoutPolicy {
    static int width(int min,int max,boolean portrait){return dimension(portrait?min:max,min,max,294);}
    static int height(int min,int max,boolean portrait){return dimension(portrait?max:min,min,max,146);}
    private static int dimension(int preferred,int min,int max,int fallback){return preferred>0?preferred:min>0?min:max>0?max:fallback;}
    static boolean columns(int width,int height,float fontScale){
        float scale=Float.isFinite(fontScale)&&fontScale>0?Math.max(1,fontScale):1;
        return height<260&&width>=280*scale;
    }
}
