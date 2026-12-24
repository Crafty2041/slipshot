/* Gun numbers. Angles are degrees, distances metres, times seconds. Players have 150 health.
   head: how many times the damage a headshot does. one: a headshot always does this much, at any distance. */
window.WEAPONS=[
 {id:'rifle',model:'dory',name:'Dory',kind:'Rifle',auto:true,rpm:660,mag:30,dmg:20,head:1.5,pellets:1,near:22,far:45,min:.65,hip:1.15,move:.9,ads:.06,zoom:.70,up:.40,side:.16,bloom:.10,reload:1.5,kick:.55,grip:[0,.012,-.20]},
 {id:'smg',model:'wasp',name:'Wasp',kind:'SMG',auto:true,rpm:930,mag:34,dmg:14,head:1.4,pellets:1,near:11,far:27,min:.5,hip:1.35,move:.45,ads:.35,zoom:.82,up:.27,side:.20,bloom:.06,reload:1.3,kick:.42,grip:[0,.0,-.17]},
 {id:'shotgun',model:'bulwark',name:'Bulwark',kind:'Shotgun',auto:false,rpm:88,mag:6,dmg:9,head:1.25,pellets:11,near:6.5,far:18,min:.22,hip:2.7,move:.2,ads:2.2,zoom:.88,up:2.3,side:.5,bloom:0,reload:1.8,kick:1.7,grip:[0,-.005,-.31]},
 {id:'cannon',model:'pell',name:'Pell',kind:'Hand cannon',auto:false,rpm:215,mag:8,dmg:46,head:2,one:150,pellets:1,near:18,far:42,min:.6,hip:.8,move:1.1,ads:.04,zoom:.72,up:1.5,side:.35,bloom:.5,reload:1.3,kick:1.25,grip:[.012,-.045,.02],adsZ:-.42}];
