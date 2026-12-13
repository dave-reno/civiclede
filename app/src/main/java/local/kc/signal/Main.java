package local.kc.signal;
import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.webkit.*;
import android.widget.Toast;
import android.view.*;
import android.view.translation.*;
import android.icu.util.ULocale;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

public final class Main extends Activity {
    private WebView page;
    private final PhotoLoader photos=new PhotoLoader();
    private String incoming="",dest="",pendingExport=null,cache="";
    private boolean loaded=false;
    private final BroadcastReceiver receiver=new BroadcastReceiver(){
        public void onReceive(Context c,Intent i){js("syncNow()");}
    };
    void js(String cmd){runOnUiThread(()->{if(!isDestroyed()&&loaded)page.evaluateJavascript(cmd,null);});}
    void accept(Intent intent){
        dest=intent.getStringExtra("tab");if(dest==null)dest="";
        if(Intent.ACTION_SEND.equals(intent.getAction())){
            String shared=intent.getStringExtra(Intent.EXTRA_TEXT);
            if(shared!=null)incoming=shared.substring(0,Math.min(shared.length(),5000));
        }
    }
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);accept(intent);js("intentCheck()");}
    @Override public void onCreate(Bundle b){
        super.onCreate(b);accept(getIntent());
        int ink=Color.rgb(13,34,46);
        if(Build.VERSION.SDK_INT<35){
            getWindow().setStatusBarColor(ink);
            getWindow().setNavigationBarColor(Color.WHITE);
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
        android.widget.FrameLayout shell=new android.widget.FrameLayout(this);
        shell.setBackgroundColor(ink);
        if(Build.VERSION.SDK_INT>=35)shell.setOnApplyWindowInsetsListener((v,i)->{
            android.graphics.Insets s=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
            v.setPadding(s.left,s.top,s.right,s.bottom);
            return WindowInsets.CONSUMED;
        });
        page=new WebView(this);page.setBackgroundColor(ink);
        WebSettings cfg=page.getSettings();
        cfg.setJavaScriptEnabled(true);cfg.setAllowFileAccess(false);cfg.setAllowContentAccess(false);cfg.setBlockNetworkLoads(true);
        page.setWebViewClient(new WebViewClient(){
            public void onPageFinished(WebView v,String u){loaded=true;}
            public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                Uri link=r.getUrl();
                if(r.isForMainFrame()&&r.hasGesture()&&"https".equals(link.getScheme())&&link.getHost()!=null&&link.getUserInfo()==null){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,link).addCategory(Intent.CATEGORY_BROWSABLE));}
                    catch(Exception e){msg("Could not open link");}
                }
                return true;
            }
        });
        page.addJavascriptInterface(new Reader(),"Phone");
        shell.addView(page);setContentView(shell);
        if(Build.VERSION.SDK_INT>=33)registerReceiver(receiver,new IntentFilter(Collector.DONE),Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(receiver,new IntentFilter(Collector.DONE));
        page.loadUrl("file:///android_asset/index.html");
    }
    void msg(String s){runOnUiThread(()->Toast.makeText(this,s,Toast.LENGTH_SHORT).show());}
    @Override public void onBackPressed(){page.evaluateJavascript("typeof goBack==='function' && goBack()",v->{if(!"true".equals(v))moveTaskToBack(true);});}
    @Override protected void onDestroy(){unregisterReceiver(receiver);photos.close();page.destroy();super.onDestroy();}
    @Override protected void onResume(){super.onResume();js("resumeCheck()");}
    void translated(long id,String result){js("translated("+id+","+JSONObject.quote(result)+")");}
    @android.annotation.TargetApi(31)
    private void onDevice(String text,long id){
        try{
            TranslationManager m=getSystemService(TranslationManager.class);
            if(m==null){translated(id,"");return;}
            TranslationSpec from=new TranslationSpec(new ULocale("es"),TranslationSpec.DATA_FORMAT_TEXT);
            TranslationSpec to=new TranslationSpec(new ULocale("en"),TranslationSpec.DATA_FORMAT_TEXT);
            m.createOnDeviceTranslator(new TranslationContext.Builder(from,to).build(),getMainExecutor(),tr->{
                if(tr==null){translated(id,"");return;}
                try{
                    TranslationRequest req=new TranslationRequest.Builder().setTranslationRequestValues(Collections.singletonList(TranslationRequestValue.forText(text))).build();
                    tr.translate(req,null,getMainExecutor(),res->{
                        try{
                            TranslationResponseValue value=res.getTranslationResponseValues().get(0);
                            CharSequence txt=value==null?null:value.getText();
                            translated(id,txt==null||txt.toString().equals(text)?"":txt.toString());
                        }catch(Exception e){translated(id,"");}finally{tr.destroy();}
                    });
                }catch(Exception e){tr.destroy();translated(id,"");}
            });
        }catch(Exception e){translated(id,"");}
    }
    public final class Reader {
        @JavascriptInterface public String intent(){
            JSONArray j=new JSONArray().put(dest).put(incoming);incoming="";dest="";return j.toString();
        }
        @JavascriptInterface public String get(){return Collector.prefs(Main.this).getString("user","{}");}
        @JavascriptInterface public boolean save(String s,String rules){
            if(s.length()>5000000)return false;
            Collector.prefs(Main.this).edit().putString("user",s).putString("rules",rules).apply();return true;
        }
        @JavascriptInterface public String status(){
            SharedPreferences p=Collector.prefs(Main.this);
            return new JSONArray().put(Collector.busy.get()).put(Collector.progress).put(Collector.total).put(Collector.error)
            .put(p.getInt("hours",0)).put(getSystemService(NotificationManager.class).areNotificationsEnabled()).toString();
        }
        @JavascriptInterface public void schedule(int hours){
            if(hours!=0&&hours!=1&&hours!=3&&hours!=6)return;
            try{
                int actual=Collector.schedule(Main.this,hours);
                Collector.prefs(Main.this).edit().putInt("hours",actual).apply();
                if(actual>0&&Build.VERSION.SDK_INT>=33&&checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=0)
                    runOnUiThread(()->requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},20));
            }catch(Exception e){msg("Could not schedule background checks");}
        }
        @JavascriptInterface public void refresh(){Collector.start(Main.this,false,null);}
        @JavascriptInterface public void photo(String url,int id){
            photos.request(url,id,(ticket,jpeg)->js("photoReady("+ticket+",'"+jpeg+"')"));
        }
        @JavascriptInterface public int snapshot(){try{cache=Collector.load(Main.this);return cache.length();}catch(Exception e){return -1;}}
        @JavascriptInterface public String part(int at){
            if(at<0||at>=cache.length())return "";
            int end=Math.min(cache.length(),at+190000);
            if(Character.isHighSurrogate(cache.charAt(end-1)))end--;
            String r=cache.substring(at,end);if(end==cache.length())cache="";return r;
        }
        @JavascriptInterface public void translate(String text,int id){
            if(Build.VERSION.SDK_INT>=31&&text.length()<=600)runOnUiThread(()->onDevice(text,id));else translated(id,"");
        }
        @JavascriptInterface public void share(String text){
            runOnUiThread(()->startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,text),"Share link")));
        }
        @JavascriptInterface public void exportFile(String text,boolean report){
            pendingExport=text;
            runOnUiThread(()->{
                try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(report?"text/html":"text/csv").putExtra(Intent.EXTRA_TITLE,"CivicLede-"+java.time.LocalDate.now()+(report?".html":".csv")),40);}
                catch(Exception e){msg("No document picker available");}
            });
        }
    }
    @Override protected void onActivityResult(int req,int result,Intent data){
        super.onActivityResult(req,result,data);
        if(req!=40)return;
        final String body=pendingExport;pendingExport=null;
        if(result==RESULT_OK&&data!=null&&data.getData()!=null){
            if(body==null){msg("Please export again");return;}
            new Thread(()->{
                try(OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")){out.write(body.getBytes(StandardCharsets.UTF_8));msg("Export saved");}
                catch(Exception e){msg("Could not write the export");}
            }).start();
        }
    }
}
