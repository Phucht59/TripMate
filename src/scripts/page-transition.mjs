// Exercise either event family independently: a browser may suspend a page
// without first changing document.hidden.
export function changeVisibility(page, hidden, pageRestore) {
  return page.evaluate(({hidden,pageRestore})=>{
    if(pageRestore){
      window.dispatchEvent(new PageTransitionEvent(hidden?'pagehide':'pageshow',{persisted:true}));
      return;
    }
    Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
    document.dispatchEvent(new Event('visibilitychange'));
  },{hidden,pageRestore});
}
