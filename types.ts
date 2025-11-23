export enum Gender {
  MALE = 'Masculino',
  FEMALE = 'Feminino',
}

export enum ActivityLevel {
  SEDENTARY = 'Sedentário (Pouco ou nenhum exercício)',
  LIGHT = 'Levemente Ativo (Exercício leve 1-3 dias/sem)',
  MODERATE = 'Moderadamente Ativo (Exercício moderado 3-5 dias/sem)',
  ACTIVE = 'Muito Ativo (Exercício pesado 6-7 dias/sem)',
  EXTREME = 'Extremamente Ativo (Exercício muito pesado + trabalho físico)',
}

export enum Goal {
  CUTTING = 'Perder Gordura (Déficit)',
  MAINTENANCE = 'Manter Peso',
  BULKING = 'Ganhar Massa (Superávit)',
}

export enum DietType {
  BALANCED = 'Equilibrada (Padrão)',
  LOW_CARB = 'Low Carb',
  KETOGENIC = 'Cetogênica',
  HIGH_PROTEIN = 'Alta Proteína',
}

export enum ExerciseType {
  NONE = 'Nenhum',
  WALK_5KMH = 'Esteira/Caminhada (5km/h)',
  WALK_6KMH = 'Esteira/Caminhada Rápida (6km/h)',
  RUN_10KMH = 'Corrida (10km/h)',
  CYCLING_LIGHT = 'Bicicleta (Leve/Moderada)',
  WEIGHT_TRAINING = 'Musculação (Intensa)',
}

export interface DayPlan {
  day: string;
  hasLift: boolean; // Musculação
  cardioType: ExerciseType;
  cardioMinutes: number;
}

export type WeeklyPlan = DayPlan[];

export interface UserProfile {
  age: number;
  weight: number; // kg
  height: number; // cm
  gender: Gender;
  activityLevel: ActivityLevel;
  goal: Goal;
  dietType: DietType;
  targetWeight?: number; // kg
  targetWeeks?: number; // user defined weeks to reach goal
  neck?: number; // cm, for body fat
  waist?: number; // cm, for body fat
  hip?: number; // cm, for body fat (female only)
  liftWeight?: number; // kg, for 1RM
  reps?: number; // count, for 1RM
  mealsPerDay?: number; // 3, 4, 5, 6
}

export interface HeartRateZones {
  max: number;
  zone1: string; // 50-60%
  zone2: string; // 60-70%
  zone3: string; // 70-80%
  zone4: string; // 80-90%
  zone5: string; // 90-100%
}

export interface TimelineResult {
  weeks: number;
  date: string;
  message: string;
  weeklyChange?: number; // kg per week
}

export interface Supplement {
  name: string;
  dosage: string;
  reason: string;
  timing: string;
}

export interface CalculationResults {
  bmi: number;
  bmiStatus: string;
  bmr: number; // Basal Metabolic Rate
  tdee: number; // Total Daily Energy Expenditure
  waterIntake: number; // Liters
  creatine: number; // grams
  bodyFat?: number; // Percentage
  oneRepMax?: number; // kg
  heartRate: HeartRateZones;
  timeline?: TimelineResult; // New result
  supplements: Supplement[];
  macros: {
    protein: number;
    fats: number;
    carbs: number;
    calories: number;
  };
}