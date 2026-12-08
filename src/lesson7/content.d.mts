export type Question = {prompt:string; accepted?:string[]; value?:number; unit?:string; explanation:string; objective:string};
export const lessonTitle: string;
export const activities: [string,number][];
export const quiz: [string,string[],number,string][];
export const questions: Record<number,Question[]>;
export function grade(question:Question,input:string):boolean;
