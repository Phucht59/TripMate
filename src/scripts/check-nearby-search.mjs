import assert from 'node:assert/strict';

// Use only synthetic fixes. Never ask the OS or a network geocoder.
export async function installNearbyProbe(page, current=false){
  function mock(){
    window.locateRequests=[];
    Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
      getCurrentPosition:(ok,fail)=>window.locateRequests.push({ok,fail}),
    }});
  }
  if(current)await page.evaluate(mock);
  else await page.addInitScript(mock);
}

export async function checkNearby(page,picker,search,shot,{toggleLanguage=true,keepLabel=false}={}){
  const button=picker.locator('.tm-nearby-search');
  const count=()=>page.evaluate(()=>window.locateRequests.length);
  const resolve=accuracy=>page.evaluate(value=>window.locateRequests.at(-1).ok({
    coords:{latitude:14.60064,longitude:108.29088,accuracy:value},
  }),accuracy);
  await button.waitFor();
  assert.equal(await count(),0);
  const leaks=[];
  const inspect=r=>{
    if(/14[.]60064|108[.]29088|latitude|longitude/.test(r.url()+(r.postData()??'')))leaks.push(r.method());
  };
  page.on('request',inspect);
  {
    await search.fill('hoi an');
    const landmark=picker.getByText(/Chợ đêm Hội An|Chùa Cầu|Phố cổ Hội An/).first();
    await landmark.waitFor();
    const area=picker.locator('.tm-area-matches button').filter({hasText:'Hội An, Đà Nẵng'});
    await area.waitFor();
    await shot?.('same-area');
    assert.equal(await area.count(),1);
    await area.click();
    assert.equal(await search.inputValue(),'Hội An, Đà Nẵng');
    await shot?.('town-venues');
    assert.ok(await landmark.isVisible(),'town selection keeps matching venues');
    assert.equal(await picker.getByText('Chợ đêm',{exact:true}).count(),0);
    await search.fill('12 Trần Phú, Hội An, Đà Nẵng');
    assert.equal(await landmark.count(),0);
    if(shot){
      await search.fill('hoi an, chua cau');
      assert.equal(await picker.getByText('Chùa Cầu',{exact:true}).count(),1);
    }
    assert.equal(await count(),0);
  }
  await search.fill('mang den');
  const choice=picker.locator('.tm-area-matches button').filter({hasText:/Măng Đen, Quảng Ngãi/});
  await choice.waitFor();
  await shot?.('directory');
  await choice.click();
  assert.equal(await search.inputValue(),'Măng Đen, Quảng Ngãi');
  assert(await search.evaluate(el=>el===document.activeElement));
  assert.equal(await count(),0);
  await search.fill('');
  await button.click();
  assert(await button.isDisabled());
  // A second tap may arrive before the OS prompt appears.
  await button.dispatchEvent('click');
  assert.equal(await count(),1);
  await page.evaluate(()=>window.locateRequests.at(-1).fail({code:1}));
  await picker.getByText(/Bạn chưa cho phép định vị/).waitFor();
  await button.click();
  await resolve(5000);
  await picker.getByText(/Không xác định được khu vực/).waitFor();
  await button.click();
  await search.fill('Nhà chờ');
  await resolve(10);
  await page.waitForTimeout(200);
  assert.equal(await search.inputValue(),'Nhà chờ');
  await search.fill('');
  await button.click();
  await resolve(undefined);
  await picker.getByText(/Không xác định được khu vực/).waitFor();
  const switchDirectory=process.argv.includes('--switch-directory');
  if(switchDirectory){
    const browse=picker.locator('.tm-browse-places');
    await button.click();
    await browse.click();
    assert.equal(await browse.getAttribute('aria-expanded'),'true');
    await resolve(10);
    await page.waitForTimeout(300);
    console.log('BROWSE AFTER GPS',await search.inputValue(),await browse.count());
    assert.equal(await search.inputValue(),'');
    assert.equal(await browse.getAttribute('aria-expanded'),'true');
    await browse.click();
    await button.click();
    await resolve(undefined);
    await picker.getByText(/Không xác định được khu vực/).waitFor();
  }
  if(toggleLanguage){
    const language=lang=>page.evaluate(async value=>{
      const {useLanguage}=await import('/src/lib/language.ts');
      useLanguage.getState().select(value);
    },lang);
    await language('en');
    await picker.getByText(/Area not found/).waitFor();
    assert.match(await button.innerText(),/Find my nearby area/);
  }
  await button.click();
  await page.evaluate(()=>window.locateRequests.at(-1).fail({code:2}));
  if(toggleLanguage){
    await picker.getByText(/Location unavailable/).waitFor();
    await page.evaluate(async()=>{(await import('/src/lib/language.ts')).useLanguage.getState().select('vi')});
  }
  await picker.getByText(/Chưa lấy được vị trí/).waitFor();
  await button.click();
  await resolve(10);
  await page.waitForFunction(()=>[...document.querySelectorAll('input[type=search]')].some(node=>node.value.includes('Măng Đen')));
  assert.match(await search.inputValue(),/Măng Đen/);
  assert(await search.evaluate(el=>el===document.activeElement));
  await shot?.('nearby');
  if(!keepLabel)await search.fill('');
  assert.equal(await count(),switchDirectory?8:6);
  page.off('request',inspect);
  assert.deepEqual(leaks,[]);
}

const partial=process.argv.includes('--partial-town');
export const meetingAddress=partial?'Đà Lạt, Xuân Hương':process.argv.includes('--alias-town')?'ho xuan huong dalat':'Hồ Xuân Hương, Đà Lạt, Lâm Đồng';

export const coarseVenues=[
  {id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An'},
  {id:'son-tra',name:'Bán đảo Sơn Trà',destination:'Đà Nẵng'},
];

export async function refineTown(page,picker,search,shot,variant){
  if(process.argv.includes('--coarse-area')){
    const city=picker.locator('.tm-area-matches button').filter({hasText:'Hội An, Đà Nẵng'});
    const venue=picker.getByText('Phố cổ Hội An',{exact:true});
    const typed=picker.locator('.tm-comment-custom, .tm-meeting-add');
    const requests=[];
    page.on('request',r=>requests.push(r.url()+(r.postData()??'')));
    await picker.locator('.tm-nearby-search').click();
    await page.evaluate(()=>window.locateRequests.at(-1).ok({coords:{latitude:15.87944,longitude:108.335,accuracy:2500}}));
    await page.waitForFunction(()=>[...document.querySelectorAll('input[type=search]')].some(input=>input.value==='Đà Nẵng'));
    await typed.waitFor();
    await picker.getByText('Bán đảo Sơn Trà',{exact:true}).waitFor();
    await page.waitForTimeout(500);
    assert.equal(await venue.count(),0);
    assert.equal(await search.inputValue(),'Đà Nẵng');
    await shot('coarse');
    console.log('COARSE',variant,await city.count());
    assert.equal(await city.count(),variant==='before'?0:1);
    if(variant==='before')return;
    for(const unrelated of ['12 Đà Nẵng','Đà Nẵ','Đà Nẵng, Huế','Huế']){
      await search.fill(unrelated);
      assert.equal(await city.count(),0);
      assert((await typed.innerText()).includes(unrelated));
    }
    await search.fill('da nang');
    await city.waitFor();
    await search.fill('Đà Nẵng');
    const language=lang=>page.evaluate(async value=>{
      const {useLanguage}=await import('/src/lib/language.ts');
      await useLanguage.getState().select(value);
    },lang);
    await language('en');
    await picker.getByText('Search by area',{exact:true}).waitFor();
    await language('vi');
    await picker.getByText('Tìm theo khu vực',{exact:true}).waitFor();
    await city.click();
    assert.equal(await search.inputValue(),'Hội An, Đà Nẵng');
    assert(await search.evaluate(element=>element===document.activeElement));
    await venue.waitFor();
    assert.equal(await picker.getByText('Bán đảo Sơn Trà',{exact:true}).count(),0);
    assert.equal(await page.evaluate(()=>window.locateRequests.length),1);
    assert(!requests.some(value=>/15[.]87944|108[.]335|latitude|longitude/.test(value)));
    await venue.click();
    return;
  }
  const alias=partial||process.argv.includes('--alias-town');
  if(alias||process.argv.includes('--typed-town')||process.argv.includes('--keep-text')){
    const venue=picker.getByText('Hồ Xuân Hương',{exact:true});
    const typed=picker.locator('.tm-comment-custom, .tm-meeting-add');
    await picker.locator('.tm-nearby-search').click();
    await page.evaluate(()=>window.locateRequests.at(-1).fail({code:1}));
    await picker.getByText(/Bạn chưa cho phép/).waitFor();
    const address=meetingAddress;
    if(process.argv.includes('--keep-text')){
      assert.equal(variant,'after');
      await search.fill(address);
      await venue.waitFor();
      await search.press('Enter');
      await typed.click();
      return;
    }
    await search.fill('da lat');
    await picker.locator('.tm-area-matches button').filter({hasText:'Đà Lạt, Lâm Đồng'}).first().waitFor();
    await venue.waitFor();
    await search.fill(address);
    await page.waitForTimeout(350);
    await shot(partial?'partial':alias?'alias':'typed');
    assert.equal(await search.inputValue(),address);
    assert((await typed.innerText()).includes(address));
    console.log('TYPED',variant,await venue.count());
    assert.equal(await venue.count(),variant==='before'?0:1);
    if(variant==='before')return;
    for(const invalid of ['đà lạt, 12 xuân hương','xuân hương, đà lạtx','huế, xuân hương','đà lạt, xuân hương, huế','ho xuan huong dalat, hue','12 ho xuan huong dalat','ho xuan huong dalatx','Hồ Xuân Hương, Đà Lạt, Huế','Số 1 Hồ Xuân Hương, Đà Lạt, Lâm Đồng','12 Trần Phú, Đà Lạt, Lâm Đồng']){
      await search.fill(invalid);
      assert.equal(await venue.count(),0);
      assert((await typed.innerText()).includes(invalid));
    }
    for(const valid of [...(partial?['ho xuan, da lat','da lat xuan huong','Đà Lạt, Xuân', 'xuan, da lat']:[]),...(alias?['dalat','DALAT, ho xuan huong','Hồ Xuân Hương, Dalat, Lâm Đồng','dalat, lam dong, xuan huong']:[]),'da lat, lam dong','Da Lat, Lam Dong, xuan huong','ho xuan huong,da lat,lam dong']){
      await search.fill(valid);
      await venue.waitFor();
      assert.equal(await search.inputValue(),valid);
    }
    await search.fill(address);
    await venue.waitFor();
    assert.equal(await page.evaluate(()=>window.locateRequests.length),1);
    await venue.click();
    return;
  }
  const venue=picker.getByText('Chùa Cầu',{exact:true});
  await search.fill('hoi an');
  await picker.locator('.tm-area-matches button').filter({hasText:'Hội An, Đà Nẵng'}).click();
  await venue.waitFor();
  const area='Hội An, Đà Nẵng';
  await search.press('End');
  await search.pressSequentially(', chua cau');
  assert.equal(await search.inputValue(),area+', chua cau');
  await page.waitForTimeout(250);
  await shot('refined');
  console.log('REFINE',variant,await venue.count());
  assert.equal(await venue.count(),variant==='before'?0:1);
  if(variant==='before')return;
  await search.fill('chua cau, '+area);
  await venue.waitFor();
  await search.fill('12 Trần Phú, '+area);
  assert.equal(await venue.count(),0);
  await search.fill('chua cau, Hội An, Huế');
  assert.equal(await venue.count(),0);
  await search.fill('chua cau');
  await picker.locator('button').filter({hasText:/Chùa Cầu.*Hội An/}).first().waitFor();
  assert.equal(await page.evaluate(()=>window.locateRequests.length),0);
  await search.fill('');
  await picker.locator('.tm-nearby-search').click();
  await page.evaluate(async()=>{
    const {destinations}=await import('/src/lib/vietnam.ts');
    const city=destinations.find(place=>place.id===1580541);
    window.locateRequests.at(-1).ok({coords:{latitude:city.lat,longitude:city.lon,accuracy:10}});
  });
  await page.waitForFunction(area=>[...document.querySelectorAll('input[type=search]')].some(input=>input.value===area),area);
  await search.press('End');
  await search.pressSequentially(' chua');
  await venue.waitFor();
  await venue.click();
}

const landmarks=process.argv.includes('--landmarks');
const gpsPress=process.argv.includes('--gps-press');
const clearPin=process.argv.includes('--clear-pin');
const gpsArea=process.argv.includes('--gps-area');
const gpsRange=gpsArea||process.argv.includes('--gps-range');
const gpsDouble=process.argv.includes('--gps-double');
export const proximity=gpsDouble||gpsRange||clearPin||gpsPress||landmarks||process.argv.includes('--proximity');
export const huePlaces=[
  {id:'dai-noi',name:'Đại Nội Huế',destination:'Huế',coordinates:[16.46972,107.57778]},
  {id:'other',name:'Quán bên sông',destination:'Huế'},
  {id:'thien-mu',name:'Chùa Thiên Mụ',destination:'Huế',coordinates:[16.453599,107.544812]},
];

export async function checkProximity(page,picker,search,variant,surface,shot){
  const leaks=[];
  page.on('request',r=>{
    if(/16[.]4(54|66)|107[.]545|latitude|longitude/.test(r.url()+(r.postData()??'')))leaks.push(r.method());
  });
  const rows=picker.locator('[data-meeting-venue]');
  if(gpsDouble){
    await page.evaluate(()=>import('/src/lib/vietnam.ts').then(()=>true));
    const button=picker.locator('.tm-nearby-search');
    await button.scrollIntoViewIfNeeded();
    const box=await button.boundingBox();
    const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2);
    await page.touchscreen.tap(x,y);
    await page.evaluate(()=>window.locateRequests.at(-1).ok({coords:{latitude:16.454,longitude:107.545,accuracy:20}}));
    await page.waitForTimeout(130);
    const hit=await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('button')?.className??'outside',[x,y]);
    await page.touchscreen.tap(x,y);
    await page.waitForTimeout(400);
    console.log('DOUBLE GPS',surface,variant,hit,await search.isVisible());
    if(shot)await page.screenshot({path:'.local/launch/v4-double-gps-'+surface+'-'+variant+'.png'});
    assert.deepEqual(leaks,[]);
    assert.equal(await page.evaluate(()=>window.locateRequests.length),1);
    if(variant==='after'){
      assert(await search.isVisible());
      assert.equal(await search.inputValue(),'Chùa Thiên Mụ, Huế');
      await rows.filter({hasText:'Chùa Thiên Mụ'}).tap();
    }
    return;
  }
  if(gpsRange){
    const button=picker.locator('.tm-nearby-search');
    if(gpsArea&&variant==='after'){
      await button.click();
      const typed='Cổng sau, 17 đường Trần Hưng Đạo';
      await search.fill(typed);
      await page.evaluate(()=>window.locateRequests.at(-1).ok({coords:{latitude:16.454,longitude:107.545,accuracy:1200}}));
      await page.waitForTimeout(450);
      assert.equal(await search.inputValue(),typed);
      assert.equal(await picker.locator('.tm-gps-area').count(),0);
      await search.fill('');
    }
    for(const [latitude,accuracy] of [[16.466,20],[16.454,1200],[16.454,20]]){
      const precise=latitude===16.454&&accuracy===20;
      await button.click();
      await page.evaluate(({latitude,accuracy})=>window.locateRequests.at(-1).ok({
        coords:{latitude,longitude:107.545,accuracy},
      }),{latitude,accuracy});
      const expected=(!gpsArea&&variant==='before')||precise?'Chùa Thiên Mụ, Huế':'Huế';
      await page.waitForFunction(value=>[...document.querySelectorAll('input[type=search]')].some(el=>el.value===value),expected);
      await rows.first().waitFor();
      await page.waitForTimeout(250);
      assert.equal(await search.inputValue(),expected);
      assert.equal(await rows.count(),expected==='Huế'?3:1);
      assert.equal(await rows.filter({hasText:'Gần bạn'}).count(),precise?1:0);
      if(gpsArea){
        const note=picker.locator('.tm-gps-area');
        assert.equal(await note.count(),Number(variant==='after'&&accuracy>200));
        if(accuracy>200){
          if(shot)await page.screenshot({path:'.local/launch/v4-gps-area-'+surface+'-'+variant+'.png'});
          if(variant==='after'){
            const language=lang=>page.evaluate(async value=>{
              const {useLanguage}=await import('/src/lib/language.ts');
              await useLanguage.getState().select(value);
            },lang);
            await language('en');
            await note.filter({hasText:/Approximate location/}).waitFor();
            await language('vi');
            await note.filter({hasText:/Vị trí gần đúng/}).waitFor();
          }
          const typed='17 đường Trần Hưng Đạo, Huế';
          await search.fill(typed);
          assert.equal(await note.count(),0);
          assert.match(await picker.locator('.tm-comment-custom, .tm-meeting-add').innerText(),/17 đường Trần Hưng Đạo, Huế/);
        }
      }
      if(!gpsArea&&shot&&latitude===16.466)await page.screenshot({path:'.local/launch/v4-gps-range-'+surface+'-'+variant+'.png'});
      if(precise)await rows.first().click();
      else await search.fill('');
    }
    assert.equal(await page.evaluate(()=>window.locateRequests.length),gpsArea&&variant==='after'?4:3);
    assert.deepEqual(leaks,[]);
    assert(!await page.evaluate(()=>/16[.]4(54|66)|107[.]545/.test(JSON.stringify([history.state,sessionStorage,localStorage]))));
    return;
  }
  if(clearPin){
    const gps=picker.locator('.tm-nearby-search');
    const clear=picker.getByRole('button',{name:/Xóa địa chỉ|Clear address/});
    await search.fill('12 Bạch Đằng, Hội An');
    await page.waitForTimeout(350);
    assert.equal(await gps.count(),0);
    if(shot)await page.screenshot({path:'.local/launch/v4-clear-pin-'+surface+'-'+variant+'.png'});
    assert.equal(await clear.count(),variant==='before'?0:1);
    if(variant==='before')return;
    const box=await clear.boundingBox();
    assert(box.width>=44&&box.height>=44);
    await clear.click();
    assert.equal(await search.inputValue(),'');
    assert(await search.evaluate(el=>el===document.activeElement));
    await gps.waitFor();
    assert.equal(await page.evaluate(()=>window.locateRequests.length),0);
    await gps.click();
    await page.evaluate(()=>window.locateRequests.at(-1).fail({code:1}));
    await picker.getByText(/Bạn chưa cho phép định vị/).waitFor();
    await search.fill('Nhà chờ '.repeat(20));
    await picker.locator('.tm-address-limit').waitFor();
    await search.press('Tab');
    assert(await clear.evaluate(el=>el===document.activeElement));
    await clear.press('Enter');
    assert.equal(await search.inputValue(),'');
    assert.equal(await picker.locator('.tm-address-limit').count(),0);
    await gps.click();
    await page.evaluate(()=>window.locateRequests.at(-1).ok({coords:{latitude:16.454,longitude:107.545,accuracy:20}}));
    const place=rows.filter({hasText:'Chùa Thiên Mụ'});
    await place.waitFor();
    assert.equal(await page.evaluate(()=>window.locateRequests.length),2);
    await place.click();
    assert.deepEqual(leaks,[]);
    return;
  }
  if(gpsPress){
    await picker.locator('.tm-browse-places').click();
    const manual=rows.filter({hasText:'Quán bên sông'});
    await manual.waitFor();
    const gps=picker.locator('.tm-nearby-search');
    await gps.click();
    await manual.scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
    const keyboard=process.argv.includes('--gps-keys');
    const touch=process.argv.includes('--gps-touch')?await page.context().newCDPSession(page):null;
    if(keyboard){
      await search.focus();
      assert(await gps.isEnabled());
      await gps.click();
      await page.evaluate(()=>window.locateRequests[0].fail({code:1}));
      await page.waitForTimeout(100);
      assert(await gps.isDisabled());
      assert.equal(await picker.getByText(/chưa cho phép định vị/).count(),0);
      await manual.focus();
    }else{
      const {x,y,width,height}=await manual.boundingBox();
      if(touch)await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2}]});
      else{
        await page.mouse.move(x+width/2,y+height/2);
        await page.mouse.down();
      }
    }
    await page.evaluate(()=>window.locateRequests.at(-1).ok({coords:{latitude:16.454,longitude:107.545,accuracy:20}}));
    if(variant==='before')await manual.waitFor({state:'detached'});
    else await page.waitForTimeout(touch?230:400);
    if(keyboard)await page.keyboard.press('Enter');
    else if(touch)await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    else await page.mouse.up();
    await page.waitForTimeout(350);
    if(shot&&!keyboard&&!touch)await page.screenshot({path:'.local/launch/v4-gps-press-'+surface+'-'+variant+'.png'});
    assert.equal(await search.isVisible(),variant==='before');
    if(variant==='before')assert.equal(await search.inputValue(),'Chùa Thiên Mụ, Huế');
    assert.equal(await page.evaluate(()=>window.locateRequests.length),keyboard?2:1);
    assert.deepEqual(leaks,[]);
    return;
  }
  const fix=async accuracy=>{
    await picker.locator('.tm-nearby-search').click();
    await page.evaluate(accuracy=>window.locateRequests.at(-1).ok({coords:{latitude:16.454,longitude:107.545,accuracy}}),accuracy);
    const coarse=accuracy>200;
    await page.waitForFunction(value=>[...document.querySelectorAll('input[type=search]')].some(el=>el.value===value),
      coarse?'Huế':variant==='before'?'Thien Mu Pagoda, Huế':'Chùa Thiên Mụ, Huế');
    if(coarse)await rows.nth(2).waitFor();
    else if(variant==='after')await rows.first().waitFor();
    else await page.waitForLoadState('networkidle');
  };
  await fix(20);
  await page.waitForTimeout(300);
  if(shot)await page.screenshot({path:'.local/launch/v4-'+(landmarks?'landmark':'near')+'-'+surface+'-'+variant+'.png'});
  if(landmarks){
    assert.equal(await rows.count(),1);
    await search.press('End');
    await search.press('Space');
    await page.waitForTimeout(150);
    assert.equal(await rows.count(),variant==='before'?0:1);
    if(variant==='before')return;
    assert.equal(await rows.filter({hasText:'Gần bạn'}).count(),0);
    for(const [query,name] of [['Thien Mu Pagoda','Chùa Thiên Mụ'],['Thien Mu Pagoda, Huế','Chùa Thiên Mụ'],
      ['Chua Thien Mu, Hue','Chùa Thiên Mụ'],['Hue Imperial City','Đại Nội'],['Đại Nội, Huế','Đại Nội']]){
      await search.fill(query);
      await rows.filter({hasText:name}).waitFor();
      assert.equal(await rows.count(),1);
      assert.equal(await search.inputValue(),query);
    }
    for(const query of ['12 Thien Mu Pagoda','Cổng 2, Chùa Thiên Mụ, Huế','Đại Nội, Đà Nẵng']){
      await search.fill(query);
      assert.equal(await rows.count(),0);
    }
    await search.fill('');
    await fix(20);
  }
  assert.equal(await rows.count(),variant==='before'?0:1);
  if(variant==='before')return;
  assert.match(await rows.first().innerText(),/Chùa Thiên Mụ/);
  const nearby=rows.filter({hasText:'Gần bạn'});
  assert.equal(await nearby.count(),1);
  await search.fill('Huế, Quán bên sông');
  await rows.filter({hasText:'Quán bên sông'}).waitFor();
  assert.equal(await nearby.count(),0);
  await search.fill('Huế');
  assert.equal(await nearby.count(),0);
  await search.fill('');
  await fix(2500);
  assert.equal(await nearby.count(),0);
  assert.match(await rows.first().innerText(),/Đại Nội/);
  await search.fill('');
  await fix(20);
  await nearby.click();
  assert.deepEqual(leaks,[]);
  assert(!await page.evaluate(()=>/16[.]454|107[.]545/.test(JSON.stringify([history.state,sessionStorage,localStorage]))));
}

export async function denyBeforeTyping(page,picker){
  if(!process.argv.includes('--denied-map'))return;
  const button=picker.locator('.tm-nearby-search');
  await button.click();
  await page.evaluate(()=>window.locateRequests.at(-1).fail({code:1}));
  await picker.getByText(/Bạn chưa cho phép định vị/).waitFor();
}

export async function openTestMap(page,link,address){
  if(!process.argv.includes('--denied-map'))return;
  const context=page.context();
  const requests=[];
  await context.route('https://www.google.com/**',route=>{
    requests.push(route.request());
    return route.fulfill({contentType:'text/html',body:'Local map stand-in'});
  });
  const popup=context.waitForEvent('page',{timeout:5000});
  await link.click();
  const tab=await popup;
  await tab.waitForLoadState('domcontentloaded');
  assert.equal(requests.length,1);
  assert.equal(requests[0].headers().referer,undefined);
  assert.equal(new URL(requests[0].url()).searchParams.get('query'),address);
  assert(await tab.evaluate(()=>window.opener===null));
  await tab.close();
  await page.bringToFront();
  await link.waitFor();
  console.log('PASS denied GPS to typed map, no referrer or opener');
}
