// #388: width, height and focus outline of the Move select per viewport, on vite preview (workerd) port 8942.
const { chromium } = require("playwright");
(async()=>{const b=await chromium.launch();for(const w of [320,390,621,860,1280]){const p=await b.newPage({viewport:{width:w,height:800}});await p.goto("http://localhost:8942/robots.txt");const DS="northeastern/data-science-ms-ptl-0da0db71be";
await p.evaluate(({key})=>{localStorage.clear();localStorage.setItem(`coursesplanner:v2:${key}:plan`,JSON.stringify({version:1,completedCourses:[],waivedCourses:[],completedCredits:{},semesters:[{id:"f",name:"Fall 2026",type:"academic",courses:[{code:"DS 5220"}]}]}))},{key:DS});
await p.goto(`http://localhost:8942/${DS}/planner`);await p.waitForSelector("article.plan-course");
console.log(w, await p.evaluate(()=>{const s=document.querySelector(".plan-course-actions select");s.focus();const r=s.getBoundingClientRect();return `move select ${Math.round(r.width)}x${Math.round(r.height)} focus-visible outline ${getComputedStyle(s).outlineStyle}`}));await p.close();}await b.close();})();
