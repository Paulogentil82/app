import React, { useState, useEffect } from 'react';
import { ActivityLevel, Gender, Goal, DietType, UserProfile, CalculationResults, WeeklyPlan, ExerciseType, DayPlan } from './types';
import { calculateAll, calculateDailyTotalBurn } from './services/calculations';
import { generateFitnessAdvice } from './services/geminiService';
import { InputField, SelectField } from './components/InputGroup';
import { ResultCard } from './components/ResultCard';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

const STORAGE_KEY = 'pauloGentilProfile_v2';
const WEEKLY_PLAN_KEY = 'pauloGentilWeeklyPlan_v1';

const INITIAL_WEEKLY_PLAN: WeeklyPlan = [
  { day: 'Segunda', hasLift: true, cardioType: ExerciseType.WALK_5KMH, cardioMinutes: 20 },
  { day: 'Terça', hasLift: true, cardioType: ExerciseType.WALK_5KMH, cardioMinutes: 20 },
  { day: 'Quarta', hasLift: true, cardioType: ExerciseType.WALK_5KMH, cardioMinutes: 20 },
  { day: 'Quinta', hasLift: true, cardioType: ExerciseType.WALK_5KMH, cardioMinutes: 20 },
  { day: 'Sexta', hasLift: true, cardioType: ExerciseType.WALK_5KMH, cardioMinutes: 20 },
  { day: 'Sábado', hasLift: false, cardioType: ExerciseType.WALK_6KMH, cardioMinutes: 45 },
  { day: 'Domingo', hasLift: false, cardioType: ExerciseType.NONE, cardioMinutes: 0 },
];

const App: React.FC = () => {
  const [profile, setProfile] = useState<UserProfile>({
    age: 25,
    weight: 70,
    height: 175,
    gender: Gender.MALE,
    activityLevel: ActivityLevel.MODERATE,
    goal: Goal.MAINTENANCE,
    dietType: DietType.BALANCED,
    targetWeight: 0,
    targetWeeks: 0,
    neck: 0,
    waist: 0,
    hip: 0,
    liftWeight: 0,
    reps: 0,
    mealsPerDay: 4
  });

  const [weeklyPlan, setWeeklyPlan] = useState<WeeklyPlan>(INITIAL_WEEKLY_PLAN);
  const [results, setResults] = useState<CalculationResults | null>(null);
  const [aiAdvice, setAiAdvice] = useState<string>('');
  const [loadingAi, setLoadingAi] = useState(false);
  const [tab, setTab] = useState<'basics' | 'bodyfat' | '1rm' | 'planner'>('basics');
  const [loaded, setLoaded] = useState(false);
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(new Date().getDay() === 0 ? 6 : new Date().getDay() - 1); // Default to today (Mon=0 in our array)
  const [showInstallModal, setShowInstallModal] = useState(false);

  // Load from local storage on mount
  useEffect(() => {
    const savedProfile = localStorage.getItem(STORAGE_KEY);
    const savedPlan = localStorage.getItem(WEEKLY_PLAN_KEY);
    
    if (savedProfile) {
      try {
        setProfile(JSON.parse(savedProfile));
      } catch (e) {
        console.error("Failed to load profile", e);
      }
    }
    
    if (savedPlan) {
      try {
        setWeeklyPlan(JSON.parse(savedPlan));
      } catch (e) {
        console.error("Failed to load plan", e);
      }
    }

    setLoaded(true);
  }, []);

  // Save to local storage on change
  useEffect(() => {
    if (loaded) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
      localStorage.setItem(WEEKLY_PLAN_KEY, JSON.stringify(weeklyPlan));
    }
  }, [profile, weeklyPlan, loaded]);

  useEffect(() => {
    const res = calculateAll(profile);
    setResults(res);
  }, [profile]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setProfile(prev => ({
      ...prev,
      [name]: (name === 'gender' || name === 'activityLevel' || name === 'goal' || name === 'dietType') ? value : Number(value)
    }));
  };

  const handlePlanChange = (index: number, field: keyof DayPlan, value: any) => {
    const newPlan = [...weeklyPlan];
    newPlan[index] = { ...newPlan[index], [field]: value };
    setWeeklyPlan(newPlan);
  };

  const handleGetAiAdvice = async () => {
    if (!results) return;
    setLoadingAi(true);
    const advice = await generateFitnessAdvice(profile, results);
    setAiAdvice(advice);
    setLoadingAi(false);
  };

  const scrollToResults = () => {
     const element = document.getElementById('results-section');
     if(element) element.scrollIntoView({ behavior: 'smooth' });
  };

  if (!loaded) return null; // Prevent hydration mismatch or flash

  // Calculate adjusted calories for the selected day
  let adjustedMacros = results ? { ...results.macros } : null;
  let activityBurn = 0;
  
  if (results && adjustedMacros) {
    const currentDayPlan = weeklyPlan[selectedDayIndex];
    activityBurn = calculateDailyTotalBurn(profile.weight, currentDayPlan);
    
    adjustedMacros.calories += activityBurn;
    
    const extraCals = activityBurn;
    if (extraCals > 0) {
      if (currentDayPlan.hasLift) {
        adjustedMacros.protein += Math.round((extraCals * 0.3) / 4);
        adjustedMacros.carbs += Math.round((extraCals * 0.5) / 4);
        adjustedMacros.fats += Math.round((extraCals * 0.2) / 9);
      } else {
        adjustedMacros.carbs += Math.round((extraCals * 0.6) / 4);
        adjustedMacros.fats += Math.round((extraCals * 0.4) / 9);
      }
    }
  }

  const macroData = adjustedMacros ? [
    { name: 'Proteína', value: adjustedMacros.protein, color: '#22c55e' }, // brand-500
    { name: 'Carboidratos', value: adjustedMacros.carbs, color: '#3b82f6' }, // blue-500
    { name: 'Gorduras', value: adjustedMacros.fats, color: '#eab308' }, // yellow-500
  ] : [];

  const mealsCount = profile.mealsPerDay || 4;
  const mealSplit = adjustedMacros ? {
    protein: Math.round(adjustedMacros.protein / mealsCount),
    carbs: Math.round(adjustedMacros.carbs / mealsCount),
    fats: Math.round(adjustedMacros.fats / mealsCount),
    calories: Math.round(adjustedMacros.calories / mealsCount),
  } : null;

  return (
    <div className="min-h-screen bg-dark-950 text-gray-100 font-sans pb-24 lg:pb-10">
      {/* Header */}
      <header className="bg-dark-900/90 backdrop-blur-md border-b border-dark-800 sticky top-0 z-40 transition-all">
        <div className="max-w-6xl mx-auto px-4 py-3 lg:py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center font-bold text-white shadow-lg shadow-brand-900/20">P</div>
            <h1 className="text-lg lg:text-xl font-bold tracking-tight">@Paulogentil82</h1>
          </div>
          <div className="flex items-center gap-2 lg:gap-4">
             <button 
               onClick={() => setShowInstallModal(true)}
               className="text-xs bg-dark-800 hover:bg-dark-700 text-gray-300 px-3 py-1.5 rounded-full border border-dark-700 flex items-center gap-1 transition-colors"
             >
               <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
               <span className="hidden sm:inline">Instalar App</span>
             </button>
             {results && (
                <div onClick={scrollToResults} className="lg:hidden text-xs bg-brand-900/30 text-brand-300 px-2 py-1 rounded border border-brand-800 cursor-pointer">
                  {results.macros.calories} kcal
                </div>
             )}
          </div>
        </div>
      </header>

      {/* Install Instructions Modal */}
      {showInstallModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setShowInstallModal(false)}>
          <div className="bg-dark-900 rounded-2xl p-6 max-w-sm w-full border border-dark-700 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-4">
              <h3 className="text-lg font-bold text-white">Como instalar o App</h3>
              <button onClick={() => setShowInstallModal(false)} className="text-gray-500 hover:text-white">✕</button>
            </div>
            
            <div className="space-y-4">
              <div className="bg-dark-800 p-3 rounded-lg border border-dark-700">
                <p className="font-bold text-brand-400 mb-1">📱 iPhone (iOS)</p>
                <p className="text-sm text-gray-300">1. Toque no botão <span className="inline-block px-1 bg-gray-700 rounded text-white">Compartilhar</span> no Safari.</p>
                <p className="text-sm text-gray-300 mt-1">2. Role para baixo e selecione <span className="font-bold text-white">"Adicionar à Tela de Início"</span>.</p>
              </div>

              <div className="bg-dark-800 p-3 rounded-lg border border-dark-700">
                <p className="font-bold text-brand-400 mb-1">🤖 Android</p>
                <p className="text-sm text-gray-300">1. Toque nos <span className="font-bold text-white">três pontinhos (⋮)</span> do Chrome.</p>
                <p className="text-sm text-gray-300 mt-1">2. Selecione <span className="font-bold text-white">"Instalar aplicativo"</span> ou "Adicionar à tela inicial".</p>
              </div>

              <button 
                onClick={() => setShowInstallModal(false)}
                className="w-full bg-brand-600 hover:bg-brand-500 text-white font-bold py-2 rounded-lg mt-2"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="max-w-6xl mx-auto px-4 py-4 lg:py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Controls */}
        <section className="lg:col-span-4 space-y-6">
          <div className="bg-dark-900 p-5 lg:p-6 rounded-2xl border border-dark-800 shadow-xl">
            <h2 className="text-lg font-bold mb-4 text-white flex items-center gap-2">
              <span className="w-1 h-6 bg-brand-500 rounded-full"></span>
              {tab === 'basics' && 'Dados Gerais'}
              {tab === 'bodyfat' && 'Gordura Corporal'}
              {tab === '1rm' && 'Força Máxima'}
              {tab === 'planner' && 'Agenda Semanal'}
            </h2>
            
            {/* Desktop Tabs - Hidden on Mobile */}
            <div className="hidden lg:grid grid-cols-4 gap-1 bg-dark-800 p-1 rounded-lg mb-6">
              <button 
                onClick={() => setTab('basics')}
                className={`py-2 text-[10px] sm:text-xs font-medium rounded-md transition-all ${tab === 'basics' ? 'bg-dark-700 text-white shadow' : 'text-gray-400 hover:text-white'}`}
              >
                Geral
              </button>
              <button 
                onClick={() => setTab('bodyfat')}
                className={`py-2 text-[10px] sm:text-xs font-medium rounded-md transition-all ${tab === 'bodyfat' ? 'bg-dark-700 text-white shadow' : 'text-gray-400 hover:text-white'}`}
              >
                Gordura
              </button>
              <button 
                onClick={() => setTab('1rm')}
                className={`py-2 text-[10px] sm:text-xs font-medium rounded-md transition-all ${tab === '1rm' ? 'bg-dark-700 text-white shadow' : 'text-gray-400 hover:text-white'}`}
              >
                Força
              </button>
              <button 
                onClick={() => setTab('planner')}
                className={`py-2 text-[10px] sm:text-xs font-medium rounded-md transition-all ${tab === 'planner' ? 'bg-brand-700 text-white shadow' : 'text-brand-400 hover:text-white'}`}
              >
                Agenda
              </button>
            </div>

            <div className="space-y-4 animate-fade-in">
              {tab === 'basics' && (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <SelectField 
                      label="Gênero" 
                      name="gender" 
                      value={profile.gender} 
                      onChange={handleInputChange} 
                      options={[
                        { value: Gender.MALE, label: 'Masculino' },
                        { value: Gender.FEMALE, label: 'Feminino' }
                      ]} 
                    />
                    <InputField label="Idade" name="age" type="number" value={profile.age} onChange={handleInputChange} suffix="anos" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <InputField label="Peso Atual" name="weight" type="number" value={profile.weight} onChange={handleInputChange} suffix="kg" />
                    <InputField label="Altura" name="height" type="number" value={profile.height} onChange={handleInputChange} suffix="cm" />
                  </div>
                  
                  <SelectField 
                    label="Nível de Atividade" 
                    name="activityLevel" 
                    value={profile.activityLevel} 
                    onChange={handleInputChange}
                    options={Object.values(ActivityLevel).map(val => ({ value: val, label: val }))}
                  />

                  <div className="p-3 bg-brand-900/10 border border-brand-900/20 rounded-lg">
                    <p className="text-[10px] text-brand-200">
                      💡 Se usar a aba "Agenda", sugerimos definir o nível de atividade como "Sedentário" ou "Leve".
                    </p>
                  </div>

                  <div className="p-3 bg-dark-800 rounded-lg border border-dark-700 space-y-3">
                     <SelectField 
                        label="Objetivo Atual" 
                        name="goal" 
                        value={profile.goal} 
                        onChange={handleInputChange}
                        options={Object.values(Goal).map(val => ({ value: val, label: val }))}
                      />
                      {profile.goal !== Goal.MAINTENANCE && (
                         <div className="grid grid-cols-2 gap-3">
                           <InputField 
                              label="Peso Meta" 
                              name="targetWeight" 
                              type="number" 
                              value={profile.targetWeight || ''} 
                              onChange={handleInputChange} 
                              suffix="kg"
                              placeholder="Ex: 80" 
                            />
                            {profile.targetWeight && profile.targetWeight !== profile.weight && (
                              <InputField 
                                label="Semanas" 
                                name="targetWeeks" 
                                type="number" 
                                value={profile.targetWeeks || ''} 
                                onChange={handleInputChange} 
                                suffix="sem"
                                placeholder="Auto" 
                              />
                            )}
                         </div>
                      )}
                      
                      {/* Timeline Feedback */}
                      {profile.targetWeeks && profile.targetWeeks > 0 && results?.timeline?.weeklyChange && (
                        <div className={`text-xs p-2 rounded ${Math.abs(results.timeline.weeklyChange) > 1.2 ? 'bg-red-900/30 text-red-300 border border-red-800' : 'bg-blue-900/30 text-blue-300 border border-blue-800'}`}>
                          Ritmo: <strong>{results.timeline.weeklyChange > 0 ? '+' : ''}{results.timeline.weeklyChange} kg/semana</strong>
                          {Math.abs(results.timeline.weeklyChange) > 1.2 && (
                            <span className="block mt-1 text-[10px] opacity-80">⚠️ Atenção: Mudança muito agressiva.</span>
                          )}
                        </div>
                      )}
                  </div>

                  <div className="pt-2 border-t border-dark-700 mt-2">
                    <SelectField 
                      label="Tipo de Dieta" 
                      name="dietType" 
                      value={profile.dietType} 
                      onChange={handleInputChange}
                      options={Object.values(DietType).map(val => ({ value: val, label: val }))}
                    />
                  </div>

                  <div className="pt-2 border-t border-dark-700 mt-2">
                    <SelectField 
                        label="Refeições por dia" 
                        name="mealsPerDay" 
                        value={profile.mealsPerDay || 4} 
                        onChange={handleInputChange}
                        options={[
                          { value: '3', label: '3 (Café, Almoço, Jantar)' },
                          { value: '4', label: '4 (Café, Almoço, Lanche, Jantar)' },
                          { value: '5', label: '5 (Mais frequente)' },
                          { value: '6', label: '6 (Atleta/Alto Volume)' },
                        ]}
                      />
                  </div>
                </>
              )}

              {tab === 'bodyfat' && (
                <>
                  <p className="text-xs text-gray-400 mb-2">Preencha para calcular % de gordura (Método Navy).</p>
                  <InputField label="Pescoço" name="neck" type="number" value={profile.neck || ''} onChange={handleInputChange} suffix="cm" placeholder="0" />
                  <InputField label="Cintura (Umbigo)" name="waist" type="number" value={profile.waist || ''} onChange={handleInputChange} suffix="cm" placeholder="0" />
                  {profile.gender === Gender.FEMALE && (
                    <InputField label="Quadril" name="hip" type="number" value={profile.hip || ''} onChange={handleInputChange} suffix="cm" placeholder="0" />
                  )}
                  <div className="p-3 bg-brand-900/20 border border-brand-900/50 rounded-lg">
                    <p className="text-xs text-brand-200">
                      💡 Mantenha a altura e peso atualizados na aba "Geral" para precisão.
                    </p>
                  </div>
                </>
              )}

              {tab === '1rm' && (
                <>
                   <p className="text-xs text-gray-400 mb-2">Estime sua carga máxima (1RM) baseado em um exercício.</p>
                   <InputField label="Carga Levantada" name="liftWeight" type="number" value={profile.liftWeight || ''} onChange={handleInputChange} suffix="kg" placeholder="Ex: 100" />
                   <InputField label="Repetições Realizadas" name="reps" type="number" value={profile.reps || ''} onChange={handleInputChange} suffix="reps" placeholder="Ex: 10" />
                   <div className="p-3 bg-brand-900/20 border border-brand-900/50 rounded-lg">
                    <p className="text-xs text-brand-200">
                      💡 Use para exercícios compostos como Supino, Agachamento e Terra.
                    </p>
                  </div>
                </>
              )}

              {tab === 'planner' && (
                <div className="space-y-4">
                  <p className="text-xs text-gray-400">Configure sua rotina semanal.</p>
                  <div className="space-y-2 max-h-[500px] overflow-y-auto pr-2 no-scrollbar">
                    {weeklyPlan.map((dayPlan, index) => (
                      <div 
                        key={dayPlan.day} 
                        onClick={() => setSelectedDayIndex(index)}
                        className={`p-3 rounded-lg border cursor-pointer transition-all ${selectedDayIndex === index ? 'bg-brand-900/20 border-brand-500' : 'bg-dark-800 border-dark-700 hover:border-gray-600'}`}
                      >
                        <div className="flex justify-between items-center mb-2">
                          <span className={`font-bold text-sm ${selectedDayIndex === index ? 'text-brand-400' : 'text-gray-300'}`}>{dayPlan.day}</span>
                          <span className="text-[10px] text-gray-500">
                             {calculateDailyTotalBurn(profile.weight, dayPlan) > 0 ? `+${calculateDailyTotalBurn(profile.weight, dayPlan)} kcal` : 'Descanso'}
                          </span>
                        </div>
                        
                        {selectedDayIndex === index && (
                          <div className="space-y-3 mt-2 border-t border-gray-700 pt-2">
                            <div className="flex items-center gap-2">
                              <input 
                                type="checkbox" 
                                checked={dayPlan.hasLift}
                                onChange={(e) => handlePlanChange(index, 'hasLift', e.target.checked)}
                                className="w-5 h-5 rounded bg-dark-700 border-gray-600 text-brand-500 focus:ring-brand-500"
                              />
                              <label className="text-xs text-gray-300">Musculação (~60min)</label>
                            </div>
                            
                            <div className="space-y-1">
                              <label className="text-[10px] uppercase text-gray-500 font-bold">Cardio</label>
                              <select 
                                value={dayPlan.cardioType}
                                onChange={(e) => handlePlanChange(index, 'cardioType', e.target.value)}
                                className="w-full bg-dark-900 border border-gray-700 text-xs text-white px-2 py-2 rounded focus:outline-none focus:border-brand-500"
                              >
                                {Object.values(ExerciseType).map(t => (
                                  <option key={t} value={t}>{t}</option>
                                ))}
                              </select>
                            </div>

                            {dayPlan.cardioType !== ExerciseType.NONE && (
                              <div className="space-y-1">
                                <label className="text-[10px] uppercase text-gray-500 font-bold">Duração (min)</label>
                                <input 
                                  type="number" 
                                  value={dayPlan.cardioMinutes}
                                  onChange={(e) => handlePlanChange(index, 'cardioMinutes', Number(e.target.value))}
                                  className="w-full bg-dark-900 border border-gray-700 text-xs text-white px-2 py-2 rounded focus:outline-none focus:border-brand-500"
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right Column: Results */}
        <section id="results-section" className="lg:col-span-8 space-y-6 scroll-mt-20">
          
          {/* Main Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
             {results && (
               <>
                  <ResultCard 
                    title="IMC (Índice Massa Corporal)" 
                    value={results.bmi} 
                    subtitle={results.bmiStatus} 
                    color={results.bmi > 24.9 || results.bmi < 18.5 ? 'orange' : 'green'} 
                  />
                  {results.timeline && (
                    <ResultCard 
                      title="Meta de Peso Estimada" 
                      value={results.timeline.weeks} 
                      unit="Semanas"
                      subtitle={results.timeline.date}
                      color={results.timeline.weeklyChange && Math.abs(results.timeline.weeklyChange) > 1.2 ? 'orange' : 'green'}
                      icon={<span className="text-2xl">📅</span>}
                    />
                  )}
                  <ResultCard 
                    title="TMB (Basal)" 
                    value={results.bmr} 
                    unit="kcal" 
                    subtitle="Repouso Absoluto"
                    color="blue"
                  />
                  <ResultCard 
                    title="GET (Gasto Total)" 
                    value={results.tdee} 
                    unit="kcal" 
                    subtitle="Manutenção"
                    color="purple"
                  />
                  <ResultCard 
                    title="Água Diária" 
                    value={results.waterIntake} 
                    unit="Litros" 
                    subtitle="Mínimo"
                    color="blue"
                  />
                  <ResultCard 
                    title="Creatina" 
                    value={results.creatine} 
                    unit="g" 
                    subtitle="Todo dia"
                    color="green"
                  />
                  <ResultCard 
                    title="% Gordura" 
                    value={results.bodyFat ? results.bodyFat : '--'} 
                    unit="%" 
                    subtitle={results.bodyFat ? "Estimativa" : "Ver aba Gordura"}
                    color={results.bodyFat ? 'orange' : 'green'} 
                  />
                  {results.oneRepMax && (
                    <ResultCard 
                        title="1RM (Força)" 
                        value={results.oneRepMax} 
                        unit="kg" 
                        subtitle="Carga Máxima"
                        color="orange"
                    />
                  )}
               </>
             )}
          </div>

           {/* Cardio Zones */}
           {results && (
            <div className="bg-dark-900 rounded-2xl p-5 border border-dark-800 shadow-xl">
              <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
                <span className="w-1 h-6 bg-red-500 rounded-full"></span>
                Zonas de Cardio
              </h2>
              <p className="text-gray-400 text-sm mb-4">
                FC Máx: <span className="font-bold text-white">{results.heartRate.max} bpm</span>
              </p>
              
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <div className="bg-dark-800 p-3 rounded-lg border-b-2 border-gray-500">
                  <span className="text-[10px] text-gray-400 block uppercase">Z1 Aquecer</span>
                  <span className="font-bold text-white text-sm">{results.heartRate.zone1}</span>
                </div>
                <div className="bg-dark-800 p-3 rounded-lg border-b-2 border-blue-500">
                  <span className="text-[10px] text-blue-400 block uppercase font-bold">Z2 Gordura</span>
                  <span className="font-bold text-white text-sm">{results.heartRate.zone2}</span>
                </div>
                 <div className="bg-dark-800 p-3 rounded-lg border-b-2 border-green-500">
                  <span className="text-[10px] text-green-400 block uppercase font-bold">Z3 Aeróbico</span>
                  <span className="font-bold text-white text-sm">{results.heartRate.zone3}</span>
                </div>
                 <div className="bg-dark-800 p-3 rounded-lg border-b-2 border-orange-500">
                  <span className="text-[10px] text-orange-400 block uppercase font-bold">Z4 Intenso</span>
                  <span className="font-bold text-white text-sm">{results.heartRate.zone4}</span>
                </div>
                 <div className="bg-dark-800 p-3 rounded-lg border-b-2 border-red-500">
                  <span className="text-[10px] text-red-400 block uppercase font-bold">Z5 Máximo</span>
                  <span className="font-bold text-white text-sm">{results.heartRate.zone5}</span>
                </div>
              </div>
            </div>
           )}

          {/* Macros Section */}
          {adjustedMacros && (
            <div className="bg-dark-900 rounded-2xl p-5 border border-dark-800 shadow-xl">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-6 gap-4">
                <div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <span className="w-1 h-6 bg-brand-500 rounded-full"></span>
                    Macros: <span className="text-brand-400">{weeklyPlan[selectedDayIndex].day}</span>
                  </h2>
                  <div className="flex items-center gap-2 mt-1">
                     <p className="text-gray-400 text-sm">
                        Total: <span className="text-brand-400 font-bold text-lg">{adjustedMacros.calories} kcal</span>
                     </p>
                     {activityBurn > 0 && (
                       <span className="text-[10px] bg-dark-800 px-2 py-0.5 rounded text-orange-400 border border-orange-900/50">
                          +{activityBurn} kcal treino
                       </span>
                     )}
                  </div>
                </div>
                
                {/* Day selector on the right for quick access */}
                <div className="flex gap-1 overflow-x-auto pb-1 max-w-full no-scrollbar w-full md:w-auto">
                  {weeklyPlan.map((d, idx) => (
                    <button
                      key={d.day}
                      onClick={() => setSelectedDayIndex(idx)}
                      className={`px-3 py-1 rounded text-xs font-bold transition-colors whitespace-nowrap ${selectedDayIndex === idx ? 'bg-brand-600 text-white' : 'bg-dark-800 text-gray-500 hover:text-white'}`}
                    >
                      {d.day.substring(0, 3)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center mb-8">
                {/* Chart */}
                <div className="h-64 w-full relative">
                   <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={macroData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {macroData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', borderRadius: '8px' }}
                          itemStyle={{ color: '#fff' }}
                        />
                      </PieChart>
                   </ResponsiveContainer>
                   <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center">
                      <span className="text-2xl font-bold text-white">{adjustedMacros.calories}</span>
                      <span className="block text-xs text-gray-500">kcal</span>
                   </div>
                </div>

                {/* Legend/Details */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-dark-800 rounded-lg border border-dark-700">
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 rounded-full bg-green-500"></div>
                      <div>
                        <p className="text-sm font-semibold text-white">Proteína</p>
                        <p className="text-xs text-gray-400">Construção</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-white">{adjustedMacros.protein}g</p>
                      <p className="text-xs text-gray-500">{adjustedMacros.protein * 4} kcal</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 bg-dark-800 rounded-lg border border-dark-700">
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                      <div>
                        <p className="text-sm font-semibold text-white">Carboidratos</p>
                        <p className="text-xs text-gray-400">Energia</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-white">{adjustedMacros.carbs}g</p>
                      <p className="text-xs text-gray-500">{adjustedMacros.carbs * 4} kcal</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 bg-dark-800 rounded-lg border border-dark-700">
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                      <div>
                        <p className="text-sm font-semibold text-white">Gorduras</p>
                        <p className="text-xs text-gray-400">Hormônios</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-white">{adjustedMacros.fats}g</p>
                      <p className="text-xs text-gray-500">{adjustedMacros.fats * 9} kcal</p>
                    </div>
                  </div>
                </div>
              </div>

               {/* MEAL SPLIT SECTION */}
              {mealSplit && (
                <div className="border-t border-dark-700 pt-6">
                  <h3 className="text-white font-bold mb-4 flex items-center gap-2">
                    <span className="text-lg">🍽️</span> Sugestão por Refeição ({mealsCount}x)
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-dark-800 p-3 rounded-lg text-center">
                       <span className="block text-gray-400 text-[10px] uppercase tracking-wide">Calorias</span>
                       <span className="block text-white font-bold text-lg">{mealSplit.calories}</span>
                    </div>
                    <div className="bg-dark-800 p-3 rounded-lg text-center border-b-2 border-green-500">
                       <span className="block text-gray-400 text-[10px] uppercase tracking-wide">Proteína</span>
                       <span className="block text-green-400 font-bold text-lg">{mealSplit.protein}g</span>
                    </div>
                    <div className="bg-dark-800 p-3 rounded-lg text-center border-b-2 border-blue-500">
                       <span className="block text-gray-400 text-[10px] uppercase tracking-wide">Carbo</span>
                       <span className="block text-blue-400 font-bold text-lg">{mealSplit.carbs}g</span>
                    </div>
                    <div className="bg-dark-800 p-3 rounded-lg text-center border-b-2 border-yellow-500">
                       <span className="block text-gray-400 text-[10px] uppercase tracking-wide">Gordura</span>
                       <span className="block text-yellow-400 font-bold text-lg">{mealSplit.fats}g</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Supplements Section */}
          {results && results.supplements.length > 0 && (
            <div className="bg-dark-900 rounded-2xl p-5 border border-dark-800 shadow-xl">
               <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
                <span className="w-1 h-6 bg-purple-500 rounded-full"></span>
                Suplementação
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                 {results.supplements.map((supp, i) => (
                   <div key={i} className="bg-dark-800 p-4 rounded-xl border border-dark-700 flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start mb-1">
                          <h4 className="font-bold text-white text-sm">{supp.name}</h4>
                          <span className="bg-purple-900/50 text-purple-300 text-[10px] px-2 py-0.5 rounded border border-purple-800">{supp.dosage}</span>
                        </div>
                        <p className="text-xs text-gray-400 mb-2">{supp.reason}</p>
                      </div>
                      <div className="pt-2 border-t border-gray-700 mt-2">
                        <span className="text-[10px] text-gray-500 uppercase font-bold">Quando: </span>
                        <span className="text-xs text-gray-300">{supp.timing}</span>
                      </div>
                   </div>
                 ))}
                 {!results.supplements.find(s => s.name === 'Creatina') && (
                    <div className="bg-dark-800 p-4 rounded-xl border border-dark-700 flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start mb-1">
                          <h4 className="font-bold text-white text-sm">Creatina</h4>
                          <span className="bg-green-900/50 text-green-300 text-[10px] px-2 py-0.5 rounded border border-green-800">{results.creatine}g</span>
                        </div>
                        <p className="text-xs text-gray-400 mb-2">Força e volume</p>
                      </div>
                      <div className="pt-2 border-t border-gray-700 mt-2">
                        <span className="text-[10px] text-gray-500 uppercase font-bold">Quando: </span>
                        <span className="text-xs text-gray-300">Todo dia</span>
                      </div>
                   </div>
                 )}
              </div>
            </div>
          )}

          {/* AI Response Section */}
          <div className="bg-gradient-to-br from-brand-900 to-dark-900 p-6 rounded-2xl border border-brand-900/30">
             <h3 className="text-white font-bold mb-2">Assistente IA</h3>
             <p className="text-sm text-gray-300 mb-4">Receba uma análise personalizada e sugestão de dieta.</p>
             <button
                onClick={handleGetAiAdvice}
                disabled={loadingAi}
                className="w-full bg-brand-600 hover:bg-brand-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-xl shadow-lg shadow-brand-900/50 transition-all flex justify-center items-center gap-2"
             >
               {loadingAi ? (
                 <>
                   <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                     <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                     <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                   </svg>
                   Gerando...
                 </>
               ) : (
                 <>✨ Consultoria IA</>
               )}
             </button>
          </div>

          {aiAdvice && (
            <div className="bg-dark-900 rounded-2xl p-6 lg:p-8 border border-brand-500/30 shadow-2xl relative overflow-hidden animate-fade-in mb-8">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-brand-400 via-blue-500 to-purple-500"></div>
              <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
                <span className="text-2xl">🤖</span> Consultoria
              </h2>
              <div className="prose prose-invert prose-brand max-w-none text-gray-300 text-sm lg:text-base">
                <div dangerouslySetInnerHTML={{ 
                  __html: aiAdvice
                    .replace(/\*\*(.*?)\*\*/g, '<strong class="text-brand-400">$1</strong>')
                    .replace(/\n/g, '<br />')
                    .replace(/- /g, '• ') 
                }} />
              </div>
              <div className="mt-6 pt-4 border-t border-gray-800 flex justify-end">
                 <button 
                   onClick={() => setAiAdvice('')}
                   className="text-sm text-gray-500 hover:text-white transition-colors"
                 >
                   Fechar
                 </button>
              </div>
            </div>
          )}

        </section>
      </main>

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className="fixed bottom-0 w-full bg-dark-900 border-t border-dark-800 z-50 lg:hidden pb-safe">
        <div className="flex justify-around items-center h-16">
          <button 
            onClick={() => { setTab('basics'); window.scrollTo({top:0, behavior:'smooth'}); }}
            className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${tab === 'basics' ? 'text-brand-500' : 'text-gray-500'}`}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <span className="text-[10px] font-medium">Geral</span>
          </button>

          <button 
            onClick={() => { setTab('bodyfat'); window.scrollTo({top:0, behavior:'smooth'}); }}
            className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${tab === 'bodyfat' ? 'text-brand-500' : 'text-gray-500'}`}
          >
             <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
             </svg>
            <span className="text-[10px] font-medium">Gordura</span>
          </button>

          <button 
            onClick={() => { setTab('1rm'); window.scrollTo({top:0, behavior:'smooth'}); }}
            className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${tab === '1rm' ? 'text-brand-500' : 'text-gray-500'}`}
          >
             <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
             </svg>
            <span className="text-[10px] font-medium">Força</span>
          </button>

           <button 
            onClick={() => { setTab('planner'); window.scrollTo({top:0, behavior:'smooth'}); }}
            className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${tab === 'planner' ? 'text-brand-500' : 'text-gray-500'}`}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="text-[10px] font-medium">Agenda</span>
          </button>
        </div>
      </nav>
    </div>
  );
};

export default App;