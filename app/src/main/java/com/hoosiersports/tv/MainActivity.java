package com.hoosiersports.tv;
import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

// Hoosier Sports Board: Google TV WebView shell around assets/index.html.
// Mirrors the proven TIME FM architecture: async native bridge with a strict
// host allowlist, network work on an executor so the page JS thread (clock,
// ticker, focus navigation, alert banners) is never blocked by HTTP.
public class MainActivity extends Activity {
 private WebView webView;
 private View customView;
 private WebChromeClient.CustomViewCallback customViewCallback;
 private final ExecutorService network=Executors.newFixedThreadPool(4);
 private final Handler main=new Handler(Looper.getMainLooper());

 // Native data fetch, restricted to approved free-data hosts. Runs on the
 // network executor; throws with a readable message on any failure.
 // Allowlist (all verified live Dec 11, 2026):
 //   site.api.espn.com  - ESPN scoreboards/schedules/rankings/summaries
 //   api.jolpi.ca       - Jolpica F1 schedule/standings/results
 //   statsapi.mlb.com   - MLB Stats API (Indianapolis Indians, Triple-A)
 //   www.youtube.com    - YouTube RSS feeds only (/feeds/videos.xml)
 private String fetchData(String url)throws Exception{
 java.net.URL u=new java.net.URL(url);String h=u.getHost();
 boolean ok="site.api.espn.com".equals(h)||"api.jolpi.ca".equals(h)||"statsapi.mlb.com".equals(h)
   ||("www.youtube.com".equals(h)&&"/feeds/videos.xml".equals(u.getPath()));
 if(!"https".equals(u.getProtocol())||!ok)throw new Exception("Blocked: domain not approved");
 javax.net.ssl.HttpsURLConnection c=(javax.net.ssl.HttpsURLConnection)u.openConnection();
 c.setInstanceFollowRedirects(false);c.setConnectTimeout(8000);c.setReadTimeout(10000);
 c.setRequestProperty("User-Agent","HoosierSportsBoard/1.0");
 try{int status=c.getResponseCode();if(status<200||status>=300)throw new Exception("Feed returned HTTP "+status);
 try(java.io.InputStream in=c.getInputStream();java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream()){
 byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1){out.write(b,0,n);
 if(out.size()>4000000)throw new Exception("Feed response too large");}
 return out.toString("UTF-8");}}finally{c.disconnect();}}

 // Deliver an async bridge result to the page: window.__hsbCallback(id, ok, payload)
 private void deliver(String callbackId,boolean ok,String payload){
 if(callbackId==null)return;
 String js="window.__hsbCallback&&window.__hsbCallback("+org.json.JSONObject.quote(callbackId)+","+ok+","+org.json.JSONObject.quote(payload==null?"":payload)+")";
 main.post(()->{if(webView!=null)webView.evaluateJavascript(js,null);});}

 @Override public void onCreate(Bundle b){super.onCreate(b);
 getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
 getWindow().getDecorView().setSystemUiVisibility(5894);
 WebView w=new WebView(this);webView=w;
 w.getSettings().setJavaScriptEnabled(true);
 w.getSettings().setDomStorageEnabled(true);
 w.getSettings().setDefaultTextEncodingName("UTF-8");
 // Highlights panel autoplays muted; OK on the remote goes fullscreen.
 w.getSettings().setMediaPlaybackRequiresUserGesture(false);
 w.getSettings().setUserAgentString("Mozilla/5.0 (Linux; Android 12; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 HoosierSportsBoard/1.0");
 w.setFocusable(true);w.setFocusableInTouchMode(true);
 // The board is a single local page; never navigate away from it. The
 // YouTube embed lives in an iframe and is not affected by this.
 w.setWebViewClient(new WebViewClient(){
  @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}});
 // HTML5 fullscreen for the highlights video (iframe requestFullscreen).
 w.setWebChromeClient(new WebChromeClient(){
  @Override public void onShowCustomView(View view,CustomViewCallback callback){
   if(customView!=null){callback.onCustomViewHidden();return;}
   customView=view;customViewCallback=callback;
   FrameLayout decor=(FrameLayout)getWindow().getDecorView();
   decor.addView(view,new FrameLayout.LayoutParams(-1,-1));
   webView.setVisibility(View.GONE);}
  @Override public void onHideCustomView(){
   if(customView==null)return;
   FrameLayout decor=(FrameLayout)getWindow().getDecorView();
   decor.removeView(customView);customView=null;
   webView.setVisibility(View.VISIBLE);
   if(customViewCallback!=null)customViewCallback.onCustomViewHidden();
   customViewCallback=null;webView.requestFocus();}});
 w.addJavascriptInterface(new Object(){
  // Async: returns immediately; result arrives via window.__hsbCallback.
  @android.webkit.JavascriptInterface public void dataAsync(String url,String callbackId){
   network.execute(()->{try{deliver(callbackId,true,fetchData(url));}
   catch(Exception e){deliver(callbackId,false,e.getMessage()==null?"Feed unavailable":e.getMessage());}});}
 },"SportsData");
 setContentView(w);w.loadUrl("file:///android_asset/index.html");w.requestFocus();
 }

 @Override public boolean onKeyDown(int keyCode,KeyEvent event){
 // TCL remote: Menu/Info toggles the diagnostics screen.
 if(keyCode==KeyEvent.KEYCODE_MENU||keyCode==KeyEvent.KEYCODE_INFO){
  if(webView!=null)webView.evaluateJavascript("window.__hsbToggleDiagnostics&&window.__hsbToggleDiagnostics()",null);
  return true;}
 if(keyCode==KeyEvent.KEYCODE_BACK){
  // Back exits video fullscreen first, then diagnostics, else exits app.
  if(customView!=null&&webView!=null){
   webView.evaluateJavascript("document.exitFullscreen&&document.exitFullscreen()",null);
   return true;}
  if(webView!=null){
   webView.evaluateJavascript("window.__hsbBack?window.__hsbBack():false",value->{
    if(!"true".equals(value))finish();});
   return true;}}
 return super.onKeyDown(keyCode,event);}

 @Override public void onDestroy(){network.shutdownNow();super.onDestroy();}
}
