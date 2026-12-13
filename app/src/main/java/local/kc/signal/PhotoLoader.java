package local.kc.signal;

import android.graphics.Bitmap;
import android.graphics.ImageDecoder;
import android.util.Base64;
import java.io.*;
import java.net.URI;
import java.nio.ByteBuffer;
import java.util.Locale;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;

/** Keep the WebView offline. Only downsampled static JPEG data reaches the page. */
final class PhotoLoader {
    private static final int CAP=4*1024*1024;
    private final ThreadPoolExecutor workers=new ThreadPoolExecutor(3,3,20,TimeUnit.SECONDS,new ArrayBlockingQueue<Runnable>(6));
    interface Result {void done(int ticket,String jpeg);}
    PhotoLoader(){workers.allowCoreThreadTimeOut(true);}
    void request(String url,int ticket,Result callback){
        if(!FeedPhoto.allowed(url)){callback.done(ticket,"");return;}
        try{
            workers.execute(()->{
                String output="";
                try{output=read(url);}catch(Exception ignored){/* Leave the text card as it is. */}
                if(!workers.isShutdown())callback.done(ticket,output);
            });
        }catch(RejectedExecutionException e){callback.done(ticket,"");}
    }
    void close(){workers.shutdownNow();}
    private static String read(String url)throws IOException{
        HttpsURLConnection c=(HttpsURLConnection)URI.create(url).toURL().openConnection();
        byte[] bytes;
        try{
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(4500);c.setReadTimeout(6000);
            c.setUseCaches(false);
            c.setRequestProperty("User-Agent","CivicLede/1.6 (personal Android news reader)");
            c.setRequestProperty("Accept","image/jpeg, image/png, image/webp");
            if(c.getResponseCode()!=200||c.getContentLengthLong()>CAP)return "";
            String type=c.getContentType();
            if(type==null||!type.toLowerCase(Locale.ROOT).split(";",2)[0].trim().matches("image/(jpeg|jpg|png|webp)"))return "";
            try(InputStream in=c.getInputStream();ByteArrayOutputStream buf=new ByteArrayOutputStream()){
                byte[] block=new byte[16384];int n;
                long deadline=System.nanoTime()+TimeUnit.SECONDS.toNanos(9);
                while((n=in.read(block))!=-1){
                    if(Thread.currentThread().isInterrupted()||buf.size()+n>CAP||System.nanoTime()>deadline)return "";
                    buf.write(block,0,n);
                }
                bytes=buf.toByteArray();
            }
        }finally{c.disconnect();}
        if(bytes.length==0)return "";
        Bitmap b=ImageDecoder.decodeBitmap(ImageDecoder.createSource(ByteBuffer.wrap(bytes)),(decoder,info,source)->{
            int w=info.getSize().getWidth(),h=info.getSize().getHeight();
            if(info.isAnimated()||!info.getMimeType().matches("image/(jpeg|png|webp)")||Math.min(w,h)<96||
                (long)w*h>32000000L||w>4*h||h>3*w)throw new IllegalArgumentException("Unsupported photo");
            decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
            double scale=Math.min(1.0,800.0/Math.max(w,h));
            if(scale<1)decoder.setTargetSize((int)(w*scale),(int)(h*scale));
        });
        try(ByteArrayOutputStream result=new ByteArrayOutputStream()){
            if(!b.compress(Bitmap.CompressFormat.JPEG,80,result)||result.size()>360000)return "";
            return Base64.encodeToString(result.toByteArray(),Base64.NO_WRAP);
        }finally{b.recycle();}
    }
}
