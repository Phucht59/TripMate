import type {CaseCommand,CaseRow,StaffIdentity,StaffRole,AdminModule} from '@tripmate/api-contract/admin';
import {modules} from './access.ts';

export const areas:Record<CaseRow['kind'],AdminModule>={
  user:'AD-02',report:'AD-03',appeal:'AD-03',pin:'AD-04',content:'AD-05',ranking:'AD-06',
  privacy:'AD-07',incident:'AD-08',cost:'AD-09',access:'AD-10',
};
const owners:Record<CaseRow['kind'],StaffRole[]>={
  user:['support'],report:['moderation'],appeal:['moderation'],pin:['places'],
  content:['places','moderation'],ranking:['analysis'],privacy:['support'],
  incident:['operations'],cost:['analysis','operations'],access:['access'],
};
export type WorkItem=CaseRow & {
  support?:CaseCommand['support'];sourceAudit?:boolean;issue?:'missing'|'incorrect'|'duplicate'|'outdated';decision?:CaseCommand['decision'];proposer?:string;decisionBy?:string;originalReviewer?:string;priorCase?:string;
  evidence:string[];openedBy?:string;target?:string;closed:boolean;
};
export function inScope(staff:StaffIdentity,row:Pick<CaseRow,'region'|'kind'>){
  return staff.enabled && modules(staff).includes(areas[row.kind]) &&
    (staff.regions.includes('VN') || staff.regions.includes(row.region));
}
export function eligible(staff:StaffIdentity,row:WorkItem){
  return inScope(staff,row) && owners[row.kind].some(role=>staff.roles.includes(role)) && row.originalReviewer!==staff.id;
}
export type Action=CaseCommand['action'];
export function transitions(staff:StaffIdentity,row:WorkItem):Partial<Record<Action,CaseRow['state']>>{
  if(!inScope(staff,row))return {};
  const reviewer=staff.roles.includes('review') && row.proposer!==staff.id &&
    (row.kind!=='access' || (staff.regions.includes('VN') && row.target!==staff.id)) &&
    row.originalReviewer!==staff.id && row.assignee!==staff.id && row.openedBy!==staff.id;
  const operator=staff.roles.includes('operations') || (row.kind==='access' && staff.roles.includes('access'));
  const owner=staff.id===row.assignee && eligible(staff,row);
  const canClaim=operator || (row.assignee===null && eligible(staff,row));
  switch(row.state){
    case 'received':return operator || eligible(staff,row)?{triage:'triaged'}:{};
    case 'triaged':return canClaim?{assign:'assigned'}:{};
    case 'assigned':return {...(owner && {investigate:'investigating' as const}),...(operator && {assign:'assigned' as const})};
    case 'returned':
      if(row.kind==='access' || row.kind==='content' || row.kind==='ranking')return owner?{close:'closed'}:{};
      return owner?{propose:'proposed'}:{};
    case 'investigating':
      if(!owner)return {};
      if(row.kind==='incident' || row.kind==='privacy' || (row.kind==='ranking' && row.sourceAudit))return {verify:'verified'};
      return {propose:'proposed'};
    case 'proposed':return owner && row.proposer===staff.id?{submit:'pending'}:{};
    case 'pending':return reviewer?{approve:'approved',return:'returned'}:{};
    case 'approved':return reviewer && staff.id===row.decisionBy?{apply:'applied'}:{};
    case 'remediation':return reviewer && staff.id===row.decisionBy?{apply:'applied',return:'returned'}:{};
    case 'applied':return owner || reviewer?{verify:'verified'}:{};
    case 'verified':return owner || reviewer?{close:'closed'}:{};
    case 'closed':return row.kind==='incident' && operator?{reopen:'assigned'}:{};
    default:return {};
  }
}
