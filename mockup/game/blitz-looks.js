/* QB Sense VR: the 11v11 looks of Blitz Recognition, shared by the 3D drill (blitz-3d.html) and the 2D diagram
   (blitz-2d.js). The 5v5 looks are in flag-rush.js. All in yards from the ball: across, downfield.

   "show" changes where a player starts, "creep" is where he has walked to by the snap (the tell), "blitz" who really
   comes and through which lane, "drop" who shows pressure but bails out, "after" where a safety goes at the snap: a
   spot, or the receiver he takes over from the blitzer. Each look lists its tells, said the way a coach would. */
window.QBBlitzLooks = {
  BASE: { CB1: [-19, 6.5], Nickel: [-11, 5], CB2: [19, 6.5], FS: [-8, 13], SS: [8, 13], LB1: [-2.4, 4.6], LB2: [2.4, 4.6] },
  LOOKS: [
  {id:'twoDeep',name:'Four-man rush, two deep',answer:'none',min:1,creep:{},blitz:{},
    what:'no blitz: only the front four rushed',tells:['Both safeties stayed deep, at about 13 yards.','The linebackers sat at their normal depth (4–5 yards), feet still.','The nickel stayed off the slot, 5 yards deep.']},
  {id:'oneDeep',name:'Four-man rush, one deep',answer:'none',min:1,show:{SS:[6.5,8.5],FS:[0,14]},creep:{},blitz:{},after:{FS:[0,18],SS:[9,8]},
    what:'no blitz: one safety rolled down to 8 yards, but only the front four rushed',tells:['One safety in the middle of the field and the other down at 8 yards: a three-deep look.','The linebackers stayed at normal depth; nobody walked up to the line.','A safety at 8 yards is a run-pass player, not a blitzer: blitzers creep to the line.']},
  {id:'willLeft',name:'Linebacker blitz, left',answer:'left',min:1,creep:{LB1:[-2.5,1.8],FS:[-4,13]},blitz:{LB1:[-2.6,-.4]},after:{FS:[-3,16],SS:[9,17]},
    what:'the left linebacker blitzed through the B gap, between your guard and tackle',tells:['The left linebacker crept up from 4½ yards to the line, weight forward, eyes on the ball.','The safety on that side slid toward the middle to cover for him.']},
  {id:'mikeRight',name:'Linebacker blitz, right',answer:'right',min:1,creep:{LB2:[2.5,1.8],SS:[4,13]},blitz:{LB2:[2.6,-.4]},after:{FS:[-9,17],SS:[3,16]},
    what:'the right linebacker blitzed through the B gap, between your guard and tackle',tells:['The right linebacker crept up from 4½ yards to the line, weight forward, eyes on the ball.','The safety on that side slid toward the middle to cover for him.']},
  {id:'nickelLeft',name:'Nickel blitz, left',answer:'left',min:2,creep:{Nickel:[-9.4,1.3],FS:[-12,11]},blitz:{Nickel:[-5.6,-1]},after:{FS:'Slot',SS:[2,18]},
    what:'the nickel blitzed off the left edge',tells:['The nickel walked down from 5 yards to the line, inside the slot: he can no longer cover him from there.','The safety on that side rotated over the top of the slot, to cover for the nickel.']},
  {id:'safetyRight',name:'Safety blitz, right',answer:'right',min:3,creep:{SS:[5.6,3.2],FS:[0,14]},blitz:{SS:[5.4,-1]},after:{FS:[0,18]},
    what:'the right safety blitzed outside the tackle',tells:['The right safety crept down from 13 yards to about 3, just outside your right tackle.','The other safety moved to the middle of the field: one deep, so the defense has an extra man to send.']},
  {id:'cornerLeft',name:'Corner blitz, left',answer:'left',min:4,show:{CB1:[-18,3.5]},creep:{CB1:[-16.3,1.4],FS:[-15,12]},blitz:{CB1:[-6.6,-1.6]},after:{FS:'X',SS:[2,18]},
    what:'the left corner blitzed off the edge',tells:['The left corner came up tight to the line, inside the receiver, with his eyes on you, not on the receiver.','The safety on that side drifted out over the receiver, to take the corner\'s man.']},
  {id:'cornerRight',name:'Corner blitz, right',answer:'right',min:4,show:{CB2:[18,3.5]},creep:{CB2:[16.3,1.4],SS:[15,12]},blitz:{CB2:[6.6,-1.6]},after:{FS:[-2,18],SS:'Z'},
    what:'the right corner blitzed off the edge',tells:['The right corner came up tight to the line, inside the receiver, with his eyes on you, not on the receiver.','The safety on that side drifted out over the receiver, to take the corner\'s man.']},
  {id:'doubleA',name:'Double A-gap blitz',answer:'middle',min:3,creep:{LB1:[-.65,1.8],LB2:[.65,1.8],FS:[0,14],SS:[8,9]},blitz:{LB1:[-.7,-.4],LB2:[.7,-.4]},after:{FS:[0,18],SS:[9,8]},
    what:'both linebackers blitzed up the middle, through the A gaps',tells:['Both linebackers walked up into the A gaps, either side of your center.','Only one safety stayed deep: the defense has the numbers to send both.']},
  {id:'cover0',name:'Cover 0 blitz',answer:'middle',min:5,show:{CB1:[-18.6,1.6],Nickel:[-10.6,1.8],CB2:[18.6,1.6]},creep:{LB1:[-.65,1.8],LB2:[.65,1.8],FS:[-2.6,5.5],SS:[2.6,5.5]},blitz:{LB1:[-.7,-.4],LB2:[.7,-.4]},after:{FS:[-1.8,5],SS:[3,6]},
    what:'Cover 0: both linebackers came up the middle with nobody deep',tells:['Nobody stayed deep: both safeties came down to 5 yards.','Every defensive back pressed up on a receiver, and both linebackers sat in the A gaps.','No deep safety means man coverage everywhere and pressure up the middle: the ball must come out now.']},
  {id:'simPressure',name:'Simulated pressure',answer:'none',min:6,creep:{LB1:[-.65,1.8],LB2:[.65,1.8]},blitz:{},drop:['LB1','LB2'],
    what:'no blitz: they showed double-A pressure, then both linebackers dropped out',tells:['Both linebackers walked up into the A gaps, but both safeties stayed deep at 13 yards.','With two deep and seven in coverage, they cannot send both linebackers and still cover: the look is a bluff.','At the snap both linebackers dropped into coverage; only the front four rushed.']},
  {id:'lateWill',name:'Late linebacker blitz, left',answer:'left',min:7,late:true,creep:{LB1:[-2.5,1.8],FS:[-4,13]},blitz:{LB1:[-2.6,-.4]},after:{FS:[-3,16],SS:[9,17]},
    what:'the left linebacker blitzed through the B gap, after creeping up late',tells:['The left linebacker sat at normal depth, then crept to the line in the last second before the snap.','The safety on that side slid toward the middle as he came.']},
  {id:'lateSafety',name:'Late safety blitz, right',answer:'right',min:8,late:true,creep:{SS:[5.6,3.2],FS:[0,14]},blitz:{SS:[5.4,-1]},after:{FS:[0,18]},
    what:'the right safety blitzed outside the tackle, after rotating down late',tells:['The defense showed two deep, then the right safety rotated down in the last second, to about 3 yards outside your right tackle.','The other safety spun to the middle: one deep, one extra rusher.']},
  ],
  // The diagram shows these too: one man up the middle from the first level on, and a safety from the left.
  MORE_2D: [
  {id:'mikeMiddle',name:'Linebacker blitz, middle',answer:'middle',min:1,creep:{LB2:[.65,1.8],SS:[4,13]},blitz:{LB2:[.7,-.4]},after:{FS:[-9,17],SS:[3,16]},
    what:'one linebacker blitzed up the middle, through the A gap',tells:['One linebacker walked up to the line, right next to your center.','The safety on that side slid toward the middle to cover for him.']},
  {id:'safetyLeft',name:'Safety blitz, left',answer:'left',min:3,creep:{FS:[-5.6,3.2],SS:[0,14]},blitz:{FS:[-5.4,-1]},after:{SS:[0,18]},
    what:'the left safety blitzed outside the tackle',tells:['The left safety crept down from 13 yards to about 3, just outside your left tackle.','The other safety moved to the middle of the field: one deep, so the defense has an extra man to send.']}
  ]
};
