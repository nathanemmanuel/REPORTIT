
import { GeographyData } from './types';

export const NIGERIA_GEOGRAPHY: GeographyData = {
  "Lagos": ["Ikeja", "Alimosho", "Ojo", "Ikorodu", "Badagry", "Epe"],
  "Abuja (FCT)": ["Gwagwalada", "Kuje", "Abaji", "Bwari", "Kwali", "Municipal"],
  "Kano": ["Kano Municipal", "Dala", "Fagge", "Gwale", "Tarauni", "Nassarawa"],
  "Rivers": ["Port Harcourt", "Obio-Akpor", "Okrika", "Eleme", "Oyigbo", "Ikwerre"],
  "Enugu": ["Enugu North", "Enugu South", "Enugu East", "Nsukka", "Udi", "Agwu"],
  "Oyo": ["Ibadan North", "Ibadan South West", "Ogbomosho North", "Oyo East"],
  "Kaduna": ["Kaduna North", "Kaduna South", "Zaria", "Sabon Gari"]
};

export const MOCK_FACILITIES: Record<string, string[]> = {
  "Ikeja": ["LASUTH", "Ikeja General Hospital", "Mercy Clinic"],
  "Port Harcourt": ["UPTH", "Braithwaite Memorial Specialist Hospital"],
  "Municipal": ["National Hospital Abuja", "Garki Hospital", "Maitama District Hospital"],
  "Ibadan North": ["UCH Ibadan", "Jericho Specialist Hospital"]
};
