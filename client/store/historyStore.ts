import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { useAuthStore } from './useAuthStore';
import { GeminiDetection } from '../hooks/use-gemini-vision';

export interface ScanRecord {
  id: string;
  userId?: string;
  result: GeminiDetection;
  imageUri: string;
  scannedAt: string;
  synced?: boolean;
  /** Where the scan originated */
  sourceType?: "image" | "video" | "live";
}

interface HistoryState {
  records: ScanRecord[];
  addRecord: (result: GeminiDetection, imageUri: string, sourceType?: ScanRecord["sourceType"]) => Promise<void>;
  fetchHistory: () => Promise<void>;
  clearHistory: () => void;
  getUserRecords: () => ScanRecord[];
  syncOfflineRecords: () => Promise<void>;
}

const MAX_RECORDS = 50;
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export const useHistoryStore = create<HistoryState>()(
  persist(
    (set, get) => ({
      records: [],
      
      syncOfflineRecords: async () => {
        const token = useAuthStore.getState().token;
        if (!token) return;

        const state = get();
        const unsynced = state.records.filter(r => !r.synced && r.id.startsWith("local_"));
        
        if (unsynced.length === 0) return;

        const payload = unsynced.map(r => ({
            label: r.result.label,
            confidence: r.result.confidence === 'high' ? 0.9 : r.result.confidence === 'medium' ? 0.6 : 0.3,
            advice_title: r.result.emoji || '📦',
            advice_message: r.result.description + (r.result.tips ? `\n\n💡 Кеңес: ${r.result.tips}` : ''),
            advice_type: r.result.isWarning ? 'warning_card' : 'info_card',
            image_uri: r.imageUri || null
        }));

        try {
            const res = await fetch(`${API_URL}/history/sync`, {
                method: "POST",
                headers: { 
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                console.log(`Synced ${unsynced.length} records successfully.`);
                // We could re-fetch history from server to get accurate IDs, or just mark them synced locally.
                await get().fetchHistory();
            }
        } catch (e) {
            console.error("Failed to sync offline records", e);
        }
      },

      fetchHistory: async () => {
        const user = useAuthStore.getState().user;
        const token = useAuthStore.getState().token;
        const userId = user ? user.id : 'guest';
        
        try {
            const headers: any = {};
            if (token) headers['Authorization'] = `Bearer ${token}`;
            
            const res = await fetch(`${API_URL}/history/${userId}?limit=${MAX_RECORDS}`, { headers });
            if (res.ok) {
                const data = await res.json();
                const mapped: ScanRecord[] = data.map((d: any) => {
                    const isWarning = d.advice_type === 'warning_card';
                    const confStr = d.confidence >= 0.8 ? 'high' : (d.confidence >= 0.5 ? 'medium' : 'low');
                    
                    const isOldRecord = d.advice_title && d.advice_title.length > 5;
                    const emoji = isOldRecord || !d.advice_title ? '📦' : d.advice_title;
                    const desc = isOldRecord 
                                  ? `${d.advice_title}: ${d.advice_message}` 
                                  : (d.advice_message || 'Сипаттама жоқ');
                    
                    return {
                        id: d.id.toString(),
                        userId: d.user_id,
                        imageUri: d.image_uri,
                        scannedAt: d.scanned_at,
                        synced: true,
                        result: {
                            label: d.label,
                            confidence: confStr,
                            description: desc,
                            isWarning: isWarning,
                            emoji: emoji,
                        }
                    };
                });
                
                // Merge with local unsynced records
                const unsynced = get().records.filter(r => !r.synced);
                set({ records: [...unsynced, ...mapped].slice(0, MAX_RECORDS) });
            }
        } catch (error) {
            console.error("Failed to fetch history from server:", error);
        }
      },

      addRecord: async (result, imageUri, sourceType = "live") => {
        const user = useAuthStore.getState().user;
        const token = useAuthStore.getState().token;
        const userId = user ? user.id : 'guest';
        
        const confFloat = result.confidence === 'high' ? 0.9 : result.confidence === 'medium' ? 0.6 : 0.3;
        
        const payload = {
            user_id: userId,
            label: result.label,
            confidence: confFloat,
            advice_title: result.emoji || '📦',
            advice_message: result.description + (result.tips ? `\n\n💡 Кеңес: ${result.tips}` : ''),
            advice_type: result.isWarning ? 'warning_card' : 'info_card',
            image_uri: imageUri || null
        };

        const tempId = "local_" + Date.now().toString();
        const newRecord: ScanRecord = {
          id: tempId,
          userId: userId,
          result,
          imageUri: imageUri || '',
          scannedAt: new Date().toISOString(),
          synced: false,
          sourceType,
        };

        set((state) => {
          const updated = [newRecord, ...state.records].slice(0, MAX_RECORDS);
          return { records: updated };
        });

        try {
            const headers: any = { "Content-Type": "application/json" };
            if (token) headers['Authorization'] = `Bearer ${token}`;

            const res = await fetch(`${API_URL}/history/`, {
               method: "POST",
               headers,
               body: JSON.stringify(payload)
            });
            
            if (res.ok) {
                const dbRecord = await res.json();
                set((state) => ({
                    records: state.records.map(r => 
                        r.id === tempId 
                        ? { ...r, id: dbRecord.id.toString(), scannedAt: dbRecord.scanned_at, synced: true } 
                        : r
                    )
                }));
            }
        } catch (e) {
            console.error("Failed to sync record with PostgreSQL database", e);
        }
      },

      clearHistory: () => {
        const userId = useAuthStore.getState().user?.id || 'guest';
        set((state) => ({
          records: state.records.filter(r => (r.userId || 'guest') !== userId)
        }));
      },

      getUserRecords: () => {
        const userId = useAuthStore.getState().user?.id || 'guest';
        return get().records.filter(r => (r.userId || 'guest') === userId);
      }
    }),
    {
      name: 'history-storage', 
      storage: createJSONStorage(() => localStorage),
    }
  )
);
