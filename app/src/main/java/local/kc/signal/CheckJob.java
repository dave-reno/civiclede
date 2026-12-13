package local.kc.signal;
import android.app.job.*;
public class CheckJob extends JobService {
    private Thread task;
    public boolean onStartJob(JobParameters p){
        task=Collector.start(this,true,()->{if(task!=null){task=null;jobFinished(p,false);}});
        return task!=null;
    }
    public boolean onStopJob(JobParameters p){
        if(task!=null)task.interrupt();task=null;return true;
    }
}
