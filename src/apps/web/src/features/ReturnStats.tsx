import {useState} from 'react';
import {ChartNoAxesColumn} from 'lucide-react';
import {useLanguage} from '@/lib/language';
import {enableSignals,readSignals,summary} from '@/lib/returnSignals';

export function ReturnStats(){
  const en=useLanguage(s=>s.language==='en');
  const [rows,setRows]=useState(readSignals);
  const [failed,fail]=useState(false);
  const [now]=useState(Date.now);
  const totals=summary(rows??[],now);
  const ratio=([done,all]:number[])=>all?done+' / '+all:'—';
  return <section className="tm-stack tm-personal-stats">
    <h2><ChartNoAxesColumn size={19} aria-hidden/>{en?'Your activity on this device':'Hoạt động trên thiết bị này'}</h2>
    <div className="tm-card tm-stack">
      <label className="tm-check"><input type="checkbox" role="switch" checked={!!rows} onChange={e=>{
        fail(!enableSignals(e.target.checked));setRows(readSignals());
      }}/><strong>{en?'Measure useful returns privately':'Thống kê riêng những lần quay lại'}</strong></label>
      <small className="tm-muted">{en?'Optional. This browser keeps your dates, actions and reference IDs for up to 30 days.':'Tùy chọn. Trình duyệt này lưu thời điểm, thao tác và mã tham chiếu của bạn tối đa 30 ngày.'}
        {' '}<strong>{en?'Switching off clears them.':'Tắt để xóa.'}</strong></small>
      {failed && <small role="alert">{en?'Browser storage unavailable.':'Trình duyệt chưa cho phép lưu.'}</small>}
      {rows && <>
        <div>{en?'Places viewed → saved → planned in 7 days':'Điểm đã xem → lưu → xếp lịch trong 7 ngày'} · <b>{totals.places[0]?totals.places.join(' → '):'—'}</b></div>
        <div>{en?'Posts used for planning':'Bài viết đã dùng để lên lịch'} · <b>{totals.posts}</b></div>
        <div>{en?'Questions answered within 24 h':'Câu hỏi có người khác trả lời trong 24 giờ'} · <b>{ratio(totals.questions)}</b></div>
        <div>{en?'Opened suggestions':'Gợi ý đã mở'} · <b>{totals.opened}</b></div>
        <div>{en?'Added suggestions seen in plan after 24 h':'Gợi ý còn trong lịch khi mở lại sau 24 giờ'} · <b>{ratio(totals.planned)}</b></div>
        <div>{en?'Journals revisited within 7 days':'Nhật ký mở lại trong 7 ngày'} · <b>{ratio(totals.recaps)}</b></div>
        <div>{en?'Active days in the last 30 days':'Ngày có hoạt động hữu ích trong 30 ngày qua'} · <b>{totals.usefulDays}</b></div>
        <div>{en?'Group responses':'Phản hồi bình chọn'} · <b>{totals.contributions}</b> · {en?'Postcard saves':'Lần lưu bưu thiếp'} · <b>{totals.postcards}</b></div>
        <div>{en?'Useful action on day 1':'Có thao tác hữu ích vào ngày hôm sau'} · <b>{totals.d1===null?'—':totals.d1?en?'Yes':'Có':en?'No':'Chưa'}</b></div>
        <div>{en?'Useful action on day 7':'Có thao tác hữu ích vào ngày thứ 7'} · <b>{totals.d7===null?'—':totals.d7?en?'Yes':'Có':en?'No':'Chưa'}</b></div>
        <div>{en?'Posts hidden':'Lượt ẩn bài'} · {totals.hides} · {en?'Task reminders turned off':'Lượt tắt nhắc việc'} · {totals.optedOut}</div>
        <small className="tm-muted">{en?'Based on observed activity only. A dash means more time or data is needed.':'Chỉ tính những gì quan sát được trên máy này khi bạn mở lại bài viết, lịch hoặc nhật ký. Dấu gạch ngang nghĩa là chưa đủ thời gian hoặc dữ liệu.'}</small>
      </>}
    </div>
  </section>;
}
