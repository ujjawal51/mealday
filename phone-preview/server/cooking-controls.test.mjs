import test from 'node:test';
import assert from 'node:assert/strict';
import {createCookingTimer,timerText} from '../dist/cooking-timer.js';
import {weeklyCalendar} from '../dist/settings-tools.js';

test('pausing freezes remaining time and extension does not restart the alarm',()=>{
 let clock=0,tick,completed=0;
 const timer=createCookingTimer({now:()=>clock,schedule:fn=>{tick=fn;return 1;},unschedule:()=>{},onComplete:()=>completed++});
 timer.start(90000,'Toast');
 clock=10500;
 timer.pause();
 clock=150000;
 assert.equal(timerText(timer.snapshot()),'1:20');
 assert.equal(timer.start(30000),false);
 timer.extend();timer.resume();
 assert.equal(timerText(timer.snapshot()),'2:20');
 clock+=139500;
 tick();tick();
 assert.equal(completed,1);
 timer.cancel();
 assert.equal(timer.snapshot().started,false);
});
test('planning and shopping reminders can share a day without sharing an event ID',()=>{
 const date=new Date(2026,11,26,12,0);
 const plan=weeklyCalendar(6,'09:00',date);
 const shop=weeklyCalendar(6,'09:00',date,true);
 assert.notEqual(plan.match(/UID:.+/)[0],shop.match(/UID:.+/)[0]);
 for(const calendar of [plan,shop]){
   assert.match(calendar,/DTSTART:20270102T090000/);
   assert.match(calendar,/BEGIN:VALARM/);
   assert.match(calendar,/RRULE:FREQ=WEEKLY;BYDAY=SA/);
 }
});
