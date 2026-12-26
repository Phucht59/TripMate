import {useFeedVisibilitySignal} from '@/lib/feedVisibility';
import type {Post} from './PostCard';
import type {z} from 'zod';
import type {watchState,watchedQuestion} from '@tripmate/api-contract/social';
import {Link,useSearchParams} from 'react-router-dom';
import {Bell,BellRing,RefreshCw} from 'lucide-react';
import {Message,More} from '@/components/tripmate/Controls';
import {api,operationKey,useMutation,usePaged,useResource} from '@/lib/api';
import {useTranslate} from '@/lib/language';
import {useSession} from '@/lib/session';

type Watch=z.infer<typeof watchState>;
const path=(id:string)=>'/v1/posts/'+id+'/watch';
function useWatchChange(){
  const generation=useSession(state=>state.generation);
  return useMutation(({id,previous}:{id:string;previous?:string|null})=>api<Watch>(path(id),{
    method:'PUT',generation,body:{enabled:!previous,operationId:operationKey(),previous:previous??undefined},
  }));
}
export function QuestionWatch({id}:{id:string}){
  const t=useTranslate();
  const state=useResource<Watch>(path(id));
  const change=useWatchChange();
  const active=!!state.data?.enabled;
  return <div className="tm-watch-action">
    {!state.error && <button className="tm-inline-action" type="button" aria-pressed={active}
      disabled={!state.data || change.pending} onClick={async()=>{
        if(state.data && await change.run({id,previous:state.data.version}))state.refresh();
      }}>
      {active?<BellRing size={17}/>:<Bell size={17}/>}
      {t(active?'Bỏ theo dõi câu hỏi':'Theo dõi câu hỏi')}
    </button>}
    {active && <Link to="/community?feed=following&questions=1">{t('Câu hỏi đang theo dõi')}</Link>}
    <Message error={state.error??change.error} retry={state.refresh}/>
  </div>;
}
function RecentQuestions({questions}:{questions:Post[]}){
  const t=useTranslate();
  if(!questions.length)return null;
  return <div className="tm-question-suggestions">
    <h3>{t('Câu hỏi từ cộng đồng')}</h3>
    {questions.map(post=><Link key={post.id} to={'/posts/'+post.id}>{post.body}</Link>)}
  </div>;
}
export function useQuestionList(){
  const [params,setParams]=useSearchParams();
  const open=params.get('questions')==='1';
  const page=usePaged<z.infer<typeof watchedQuestion>>(open?'/v1/account/questions':null,'checked');
  useFeedVisibilitySignal(open,()=>{page.discard();page.refresh()},true);
  const empty=open && !!page.data && !page.items.length && !page.error;
  function toggle(){
    const next=new URLSearchParams(params);
    if(open)next.delete('questions');else next.set('questions','1');
    setParams(next,{replace:true,preventScrollReset:true});
  }
  return {open,page,empty,toggle};
}
export function WatchedQuestions({watch,suggestions}:{watch:ReturnType<typeof useQuestionList>;suggestions:Post[]}){
  const t=useTranslate();
  const {open,page,empty,toggle}=watch;
  const change=useWatchChange();
  const unavailable=page.items.filter(row=>!row.question);
  const clear=useMutation(async()=>{
    // Only remove the pointers missing on the pages the reader has opened.
    for(const {id,version} of unavailable){
      if(!await change.run({id,previous:version}))break;
    }
    page.refresh();
  });
  return <section className="tm-question-watch">
    <header>
      <button type="button" className="tm-inline-action" aria-expanded={open} onClick={toggle}>
        <BellRing size={17}/>{t('Câu hỏi đang theo dõi')}
      </button>
      {open && <button className="tm-icon-button" type="button" disabled={page.loading} onClick={page.refresh}
        aria-label={t('Cập nhật câu trả lời')}><RefreshCw size={17}/></button>}
    </header>
    {open && <>
      <Message loading={page.loading} error={page.error??change.error} retry={page.refresh}/>
      {empty && <>
        <p>{t('Mở một câu hỏi và chọn theo dõi để xem phản hồi ở đây.')}</p>
        <RecentQuestions questions={suggestions}/>
      </>}
      {page.items.map(({id,version,question,reply})=>question && <article key={id}>
        <Link to={'/posts/'+id}>
          <small>@{question.author.handle}</small>
          <strong>{question.body}</strong>
          {reply && <span>@{reply.author.handle} · {reply.body || reply.placeNames?.join(', ') || t('Đã gợi ý địa điểm')}</span>}
        </Link>
        <button type="button" className="tm-text-button" disabled={change.pending || clear.pending} onClick={async()=>{
          if(await change.run({id,previous:version}))page.refresh();
        }}>{t('Bỏ theo dõi')}</button>
      </article>)}
      {!!unavailable.length && <article className="tm-watch-unavailable">
        <span>{unavailable.length} {t('câu hỏi không còn hiển thị')}</span>
        <button className="tm-text-button" type="button" disabled={change.pending || clear.pending} onClick={()=>void clear.run(undefined)}>
          {t('Bỏ theo dõi')} ({unavailable.length})
        </button>
      </article>}
      <Message error={page.more.error} retry={()=>void page.more.run(undefined)}/>
      <More cursor={page.cursor} pending={page.more.pending} onMore={()=>void page.more.run(undefined)}/>
    </>}
  </section>;
}
