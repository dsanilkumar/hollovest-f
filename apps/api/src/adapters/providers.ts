/** Provider adapter contracts. Phase 1 ships no live providers: every adapter reports "not connected". */
export interface ProviderAdapter { id: string; name: string; category: string; phase: string; status(): { connected: false; reason: string } }
const stub = (id: string, name: string, category: string, phase: string): ProviderAdapter =>
  ({ id, name, category, phase, status: () => ({ connected: false, reason: 'No provider implemented in Phase 1' }) });
export const providers: ProviderAdapter[] = [
  stub('voice','AI Voice / Telephony','Communication','Later phase'), stub('whatsapp','WhatsApp Business','Communication','Later phase'),
  stub('llm','Language Model','AI','Later phase'), stub('email','Email','Communication','Later phase'),
  stub('calendar','Calendar','Scheduling','Later phase'), stub('documents','Document OCR','Documents','Later phase'),
];
