// Advanced logic — Harsh Project
const $ = (id) => document.getElementById(id);
const getDiseases = () => Array.from(document.querySelectorAll('.disease:checked')).map(x=>x.value);

function clamp(n,min,max){return Math.min(Math.max(n,min),max);}
function calcBMI(cm,kg){ if(!cm||!kg) return 0; return +(kg/((cm/100)**2)).toFixed(1); }
function mifflinBMR(age,cm,kg,sex){ return Math.round(10*kg + 6.25*cm - 5*age + (sex==='male'?5:-161)); }
function toIn(x){ return x/2.54; }

function bodyFatNavy(sex, height_cm, neck_cm, waist_cm, hip_cm){
  const h = toIn(height_cm), n = toIn(neck_cm||0), w = toIn(waist_cm||0), hp = toIn(hip_cm||0);
  // Require minimum fields
  if(sex==='male' && (h<=0 || w<=0 || n<=0 || (w-n)<=0)) return null;
  if(sex==='female' && (h<=0 || w<=0 || n<=0 || hp<=0 || (w+hp-n)<=0)) return null;
  let bf;
  if(sex==='male'){
    bf = 86.010 * Math.log10(w - n) - 70.041 * Math.log10(h) + 36.76;
  } else {
    bf = 163.205 * Math.log10(w + hp - n) - 97.684 * Math.log10(h) - 78.387;
  }
  return +(clamp(bf, 3, 65)).toFixed(1);
}

function bodyFatDeurenberg(bmi, age, sex){
  const sexInt = (sex==='male') ? 1 : 0;
  const bf = 1.2*bmi + 0.23*age - 10.8*sexInt - 5.4;
  return +(clamp(bf, 3, 65)).toFixed(1);
}

function fitnessScore(bmi, bf, age, sex){
  if(!bmi) return 0;
  const idealBMI = 21.7;
  const bmiScore = 100 - Math.abs(bmi - idealBMI)*4;
  // Healthy BF% ranges (broad): male 10–20, female 18–28
  const bfIdealLow = sex==='male'?10:18, bfIdealHigh=sex==='male'?20:28;
  let bfPenalty = 0;
  if(bf < bfIdealLow) bfPenalty = (bfIdealLow - bf)*2;
  if(bf > bfIdealHigh) bfPenalty = (bf - bfIdealHigh)*2;
  let score = bmiScore - bfPenalty;
  if(age>50) score -= (age-50)*0.6;
  return Math.round(clamp(score,0,100));
}

function macroPlan(kcal, profile, diseases){
  // Protein multiplier by profile
  const protMap = { normal:0.8, gym:1.4, athlete:1.8 };
  const weight = +$('weight').value;
  const sex = $('sex').value;
  const age = +$('age').value;
  const bmi = calcBMI(+$('height').value, weight);

  // Estimate BF to get LBM (optional)
  const bf = window.__bf || bodyFatDeurenberg(bmi, age, sex);
  const LBM = weight * (1 - (bf||0)/100);
  let protein = Math.round((protMap[profile]||0.9) * (LBM>0 ? LBM : weight));

  // Disease adjustments
  if(diseases.includes('ckd')){
    protein = Math.min(protein, Math.round(0.8 * weight));
  }

  // Carbs & fats split
  let carbPct = 0.50, fatPct = 0.30;
  if(diseases.includes('diabetes')) carbPct = 0.40;
  if(profile==='athlete') carbPct = 0.50;
  if(profile==='gym' && $('goal').value==='gain') carbPct = 0.50;

  const protKcal = protein*4;
  let remaining = Math.max(kcal - protKcal, 0);
  const carbs = Math.round((remaining * carbPct)/4);
  const fats = Math.round((remaining * fatPct)/9);
  return { protein, carbs, fats };
}

function nutrientTargets(age, sex, diseases){
  // Fiber (AI) — sex & age
  let fiber;
  if(sex==='male'){ fiber = age>50 ? 30 : 38; } else { fiber = age>50 ? 21 : 25; }
  if(diseases.includes('diabetes')) fiber += 5; // higher fiber helpful

  // Calcium
  let calcium = (age<19)?1300:(age>50?1200:1000);
  // Vitamin D — general
  const vitD = 600;
  // Iron by sex
  let iron = (sex==='male')?8:(age>50?8:18);
  // Potassium (adequate intake) — sex
  let potassium = (sex==='male')?3400:2600;
  // Magnesium — sex (upper adult range)
  let magnesium = (sex==='male')?420:320;
  // Sodium — default 2300, HTN 1500, CKD 2000 (choose stricter if multiple)
  let sodium = 2300;
  if(diseases.includes('hypertension')) sodium = Math.min(sodium,1500);
  if(diseases.includes('ckd')) sodium = Math.min(sodium,2000);

  return { fiber, calcium, vitD, iron, potassium, magnesium, sodium };
}

function foodIdeas(diseases){
  const lactoseFree = diseases.includes('lactose');
  const celiac = diseases.includes('celiac');
  const kidney = diseases.includes('ckd');

  const grains = celiac ? ['Rice','Millets (ragi, jowar, bajra)','Quinoa'] : ['Whole wheat','Oats','Millets','Brown rice'];
  const dairy = lactoseFree ? ['Lactose‑free milk/curd','Fortified soy/almond milk','Tofu','Paneer (if tolerated)'] : ['Milk/curd','Paneer','Yogurt','Cheese'];
  const potassiumNote = kidney ? ' (watch portions if CKD)' : '';

  return {
    protein: ['Paneer/tofu','Eggs','Curd/Greek yogurt','Dal & chana','Chicken/Fish'],
    fiber: grains.concat(['Veggies','Fruits']),
    calcium: dairy.concat(['Ragi','Sesame','Leafy greens']),
    iron: ['Spinach','Chana/rajma','Jaggery','Lean meats','Pumpkin seeds'],
    vitD: ['Sunlight','Fortified milk/plant milk','Egg yolk','Fish'],
    potassium: ['Banana','Coconut water','Potato/sweet potato','Tomato','Dals'].map(x=>x + potassiumNote),
    magnesium: ['Nuts','Seeds','Cocoa','Whole grains','Legumes'],
  };
}

function renderNutrients(targets, diseases){
  const ideas = foodIdeas(diseases);
  const rows = [
    ['Protein', `${window.__macros?.protein||'—'} g/day`, `Muscle & recovery — ${ideas.protein.join(', ')}.`],
    ['Carbohydrates', `${window.__macros?.carbs||'—'} g/day`, `Energy — prefer ${ideas.fiber.slice(0,3).join(', ')}.`],
    ['Fat', `${window.__macros?.fats||'—'} g/day`, `Hormones & satiety — nuts, seeds, oils in moderation.`],
    ['Fiber', `${targets.fiber} g/day`, `Gut & glycemic control — ${ideas.fiber.join(', ')}.`],
    ['Calcium', `${targets.calcium} mg/day`, `Bones — ${ideas.calcium.join(', ')}.`],
    ['Iron', `${targets.iron} mg/day`, `Oxygen transport — ${ideas.iron.join(', ')}.`],
    ['Vitamin D', `${targets.vitD} IU/day`, `Immunity & bones — ${ideas.vitD.join(', ')}.`],
    ['Potassium', `${targets.potassium} mg/day`, `BP & recovery — ${ideas.potassium.join(', ')}.`],
    ['Magnesium', `${targets.magnesium} mg/day`, `Energy & sleep — ${ideas.magnesium.join(', ')}.`],
    ['Sodium (limit)', `${targets.sodium} mg/day`, `BP control — cook from scratch, limit packaged foods.`],
  ];
  const tbody = document.querySelector('#nutriTbl tbody');
  tbody.innerHTML = rows.map(r=>`<tr><td><strong>${r[0]}</strong></td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('');
}

function generateMeals(targets, diseases){
  const B = [
    {item:'Masala oats + curd', tags:['gluten']},
    {item:'Besan chilla + paneer', tags:[]},
    {item:'Idli sambar', tags:['gluten-free']},
    {item:'Moong dal cheela', tags:[]},
    {item:'Yogurt + fruits + seeds', tags:[]},
  ];
  const L = [
    {item:'Roti, dal tadka, salad', tags:['gluten']},
    {item:'Chicken/fish + veg + rice', tags:['gluten-free']},
    {item:'Rajma chawal + salad', tags:['gluten-free']},
    {item:'Paneer bhurji + roti + salad', tags:['gluten']},
    {item:'Khichdi (dal+millets) + raita', tags:['gluten-free']},
  ];
  const S = [
    {item:'Sprouts chaat', tags:['gluten-free']},
    {item:'Peanut chikki + banana', tags:['gluten-free']},
    {item:'Boiled eggs / tofu', tags:['gluten-free']},
    {item:'Roasted chana + tea', tags:['gluten-free']},
    {item:'Yogurt + seeds', tags:[]},
  ];
  const D = [
    {item:'Millet roti + dal (lite) + sabzi', tags:[]},
    {item:'Egg/tofu curry + rice + veg', tags:['gluten-free']},
    {item:'Grilled paneer bowl + quinoa + veg', tags:['gluten-free']},
    {item:'Chicken stew + whole wheat bread', tags:['gluten']},
    {item:'Veg pulao + raita + salad', tags:['gluten-free']},
  ];

  const celiac = diseases.includes('celiac');
  const lactose = diseases.includes('lactose');
  const diabetes = diseases.includes('diabetes');
  const htn = diseases.includes('hypertension');
  const ckd = diseases.includes('ckd');

  // Helper to swap gluten meals
  function safeItem(meal){
    if(!celiac) return meal.item;
    if(meal.tags.includes('gluten')){
      return meal.item.replace(/roti/gi,'millet roti').replace(/bread/gi,'gluten‑free bread').replace(/oats/gi,'certified GF oats');
    }
    return meal.item;
  }

  // Build weekly grid
  const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const pick=(arr,i)=>arr[i%arr.length];
  const plan = days.map((d,i)=>{
    const b=safeItem(pick(B,i)), l=safeItem(pick(L,i+1)), s=safeItem(pick(S,i+2)), di=safeItem(pick(D,i+3));
    return {day:d, b,l,s,d:di};
  });

  const grid = plan.map(r=>`
    <div class="day-card">
      <div class="day-title">${r.day}</div>
      <div><strong>Breakfast:</strong> ${r.b}</div>
      <div><strong>Lunch:</strong> ${r.l}</div>
      <div><strong>Snack:</strong> ${r.s}</div>
      <div><strong>Dinner:</strong> ${r.d}</div>
    </div>
  `).join('');
  document.getElementById('mealPlan').innerHTML = `<div class="meal-grid">${grid}</div>`;

  // Notes
  const notes = [];
  if(diabetes) notes.push('Diabetes: choose lower‑GI carbs (millets, legumes, brown rice), spread carbs across meals, favor fiber.');
  if(htn) notes.push('Hypertension: cook with less salt, avoid pickles/processed snacks, prefer potassium‑rich fruits/veg.');
  if(ckd) notes.push('Kidney disease: moderate protein portions, be cautious with high‑potassium foods; follow your clinician’s plan.');
  if(lactose) notes.push('Lactose intolerance: use lactose‑free or plant milks; prefer curd/yogurt if tolerated.');
  if(diseases.includes('anemia')) notes.push('Anemia: add vitamin‑C (lemon, amla) with iron‑rich meals to improve absorption.');
  if(diseases.includes('thyroid')) notes.push('Thyroid: maintain consistent iodine; don’t overdo raw goitrogenic veg (cabbage, broccoli).');
  if(celiac) notes.push('Celiac/gluten‑free: avoid wheat/maida; use rice, millets, quinoa; check labels for hidden gluten.');
  document.getElementById('mealNotes').textContent = notes.join(' • ');
}

function generateExercise(profile){
  const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const plan = { normal:[
      '30–45 min brisk walk + mobility 10 min',
      'Bodyweight circuit (squats, pushups, rows) 3×10',
      'Rest or light yoga 20 min',
      'Jog 20–30 min + core 10 min',
      'Bodyweight circuit 3×10',
      'Cycling 30 min or sports',
      'Long walk + stretches'
    ],
    gym:[
      'Push: Bench/Pushups, Shoulders, Triceps (3–4×8–12)',
      'Pull: Rows/Pull‑downs, Biceps, Rear delts (3–4×8–12)',
      'Legs: Squat/Leg press, RDL, Calves (3–4×8–12)',
      'Rest / Mobility 20 min',
      'Full‑body + Cardio 20 min',
      'Optional cardio or sports 30–40 min',
      'Rest & stretch'
    ],
    athlete:[
      'HIIT intervals + Skill drills + Mobility',
      'Strength (compound lifts 4×5) + Core',
      'Endurance session 45–60 min',
      'Active recovery: mobility/yoga 30 min',
      'Speed/plyometrics + Accessory strength',
      'Sport‑specific practice 60–90 min',
      'Rest & deep stretching'
    ]
  }[profile||'normal'];

  const grid = days.map((d,i)=>`
    <div class="day-card">
      <div class="day-title">${d}</div>
      <div>${plan[i]}</div>
    </div>
  `).join('');

  document.getElementById('exercisePlan').innerHTML = `<div class="exercise-grid">${grid}</div>`;
}

function calculate(){
  const name = $('name').value.trim()||'Friend';
  const age = +$('age').value, cm = +$('height').value, kg = +$('weight').value;
  const sex = $('sex').value;
  const profile = $('profile').value, goal = $('goal').value;
  const pal = +$('activity').value;
  const diseases = getDiseases();
  if(!(age&&cm&&kg)){ alert('Please enter age, height and weight.'); return; }

  const bmi = calcBMI(cm,kg);
  // Body fat estimation
  const bfNavy = bodyFatNavy(sex, cm, +$('neck').value, +$('waist').value, +$('hip').value);
  const bf = bfNavy ?? bodyFatDeurenberg(bmi, age, sex);
  window.__bf = bf;

  // BMR & TDEE
  let tdee = mifflinBMR(age, cm, kg, sex) * pal;
  if(goal==='lose') tdee *= 0.85;
  if(goal==='gain') tdee *= 1.15;
  tdee = Math.round(tdee);

  // Macros and targets
  const macros = macroPlan(tdee, profile, diseases);
  window.__macros = macros;
  const targets = nutrientTargets(age, sex, diseases);

  // UI fill
  $('bmiVal').textContent = bmi || '—';
  $('bfVal').textContent = (bf? bf.toFixed(1):'—') + '%';
  const score = fitnessScore(bmi, bf, age, sex);
  $('fitScore').textContent = score + '%';
  $('calories').textContent = tdee + ' kcal';
  $('proteinTarget').textContent = macros.protein + ' g';
  $('carbTarget').textContent = macros.carbs + ' g';
  $('fatTarget').textContent = macros.fats + ' g';
  $('fitBar').style.width = score + '%';
  $('interpret').textContent = `${name}, ${bmi<18.5?'underweight':bmi<25?'healthy':bmi<30?'overweight':'obese'} BMI; body fat about ${bf?.toFixed(1)}%.`;

  renderNutrients(targets, diseases);
  generateExercise(profile);
}

document.getElementById('calcBtn').addEventListener('click', calculate);
document.getElementById('mealBtn').addEventListener('click', ()=>{
  if(!window.__macros) calculate();
  const diseases = getDiseases();
  generateMeals(window.__macros, diseases);
  document.getElementById('mealPlan').scrollIntoView({behavior:'smooth', block:'start'});
});
document.getElementById('printHeaderBtn').addEventListener('click', ()=> window.print());
document.getElementById('year').textContent = new Date().getFullYear();
