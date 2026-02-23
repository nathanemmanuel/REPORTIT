
import { GoogleGenAI, Type } from "@google/genai";
import { FeedbackCategory, Sentiment, FeedbackEvidence } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeFeedback = async (comment: string, category: FeedbackCategory, evidence?: FeedbackEvidence[]) => {
  try {
    const parts: any[] = [
      { text: `Analyze this patient feedback from a hospital in Nigeria:
      Category: ${category}
      Comment: "${comment}"
      Has Evidence: ${evidence && evidence.length > 0 ? 'Yes' : 'No'}` }
    ];

    if (evidence && evidence.length > 0) {
      const imageEvidence = evidence.find(e => e.type === 'image' && e.data);
      if (imageEvidence) {
        parts.push({
          inlineData: {
            mimeType: "image/jpeg",
            data: imageEvidence.data.split(',')[1]
          }
        });
      }
    }

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: { parts },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            sentiment: {
              type: Type.STRING,
              description: "SENTIMENT should be POSITIVE, NEUTRAL, NEGATIVE, or CRITICAL",
            },
            summary: {
              type: Type.STRING,
              description: "A short 1-sentence summary of the core issue",
            },
            priority: {
              type: Type.STRING,
              description: "Low, Medium, High, or Emergency",
            },
            evidenceVerified: {
              type: Type.BOOLEAN,
              description: "Whether the provided image supports the claim"
            },
            suggestedAction: {
              type: Type.STRING,
              description: "A concise 1-sentence recommendation referencing specific policies or protocols"
            }
          },
          required: ["sentiment", "summary", "priority", "suggestedAction"]
        },
        systemInstruction: `You are an expert Medical Quality Assurance Analyst and Civil Service Compliance Officer for the Nigerian Healthcare System. 
        Your goal is to evaluate patient feedback and provide actionable, policy-driven guidance to health administrators (LGA, State, or National).

        When suggesting actions in the 'suggestedAction' field, you MUST reference specific Nigerian frameworks:
        1. **Public Service Rules (PSR)**: Reference specific sections (e.g., PSR 030402 for 'Serious Misconduct', PSR 030301 for 'Unauthorised Absence').
        2. **MDCN (Medical and Dental Council of Nigeria) Ethics Code**: Reference for professional negligence or maltreatment.
        3. **SERVICOM Standards**: Reference for service delivery failures, wait times, and facility conditions.
        4. **NPHCDA (National Primary Health Care Development Agency) Guidelines**: For LGA-level facility issues.

        Tailor suggestions based on the category:
        - **Maltreatment**: Recommend immediate 'Administrative Query' under PSR 030402 and referral to the hospital's Ethics/Disciplinary Committee.
        - **Absenteeism**: Suggest 'Query for Absence without Leave' per PSR 030301 and a review of the 'Clock-in/Clock-out' logs.
        - **Wait Time/Facility**: Suggest a 'SERVICOM Compliance Audit' or 'Service Delivery Redesign' under National Health Act standards.
        - **Corruption/Bribery**: Escalate for 'Serious Misconduct' investigation and potential referral to ICPC/EFCC per Civil Service protocols.`
      }
    });

    const result = JSON.parse(response.text || '{}');
    return {
      sentiment: (result.sentiment?.toUpperCase() as Sentiment) || Sentiment.NEUTRAL,
      summary: result.summary || "No summary available",
      priority: result.priority || "Medium",
      evidenceVerified: result.evidenceVerified,
      suggestedAction: result.suggestedAction || "Review report manually per Public Service Rules."
    };
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return {
      sentiment: Sentiment.NEUTRAL,
      summary: "Analysis failed",
      priority: "Medium",
      suggestedAction: "Review report manually per Public Service Rules."
    };
  }
};

export const searchHealthPolicies = async (query: string) => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Find relevant Nigerian healthcare policies, Public Service Rules (PSR), or MDCN ethical guidelines for: ${query}. Focus on accountability and disciplinary measures.`,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    return {
      text: response.text,
      sources: response.candidates?.[0]?.groundingMetadata?.groundingChunks || []
    };
  } catch (error) {
    console.error("Search Grounding Error:", error);
    return { text: "Failed to fetch policy information.", sources: [] };
  }
};

export const getHospitalDetails = async (hospitalName: string, state: string) => {
  try {
    let latLng = undefined;
    try {
      const pos = await new Promise<GeolocationPosition>((res, rej) => 
        navigator.geolocation.getCurrentPosition(res, rej, { timeout: 5000 })
      );
      latLng = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
    } catch (e) {
      console.warn("Location access denied or timed out");
    }

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-lite-latest",
      contents: `Find official information about ${hospitalName} in ${state}, Nigeria. Provide its exact address and specialized services.`,
      config: {
        tools: [{ googleMaps: {} }],
        toolConfig: latLng ? {
          retrievalConfig: { latLng }
        } : undefined
      },
    });

    return {
      info: response.text,
      mapsLinks: response.candidates?.[0]?.groundingMetadata?.groundingChunks || []
    };
  } catch (error) {
    console.error("Maps Grounding Error:", error);
    return null;
  }
};
