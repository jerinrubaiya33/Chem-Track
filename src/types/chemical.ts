export interface Chemical {
  id: string;
  name: string;
  unit: string;
  openingStock: number;
}

export interface StockTransaction {
  id: string;
  chemicalId: string;
  date: string; // YYYY-MM-DD
  type: "in" | "out";
  quantity: number;
  timestamp: number;
}

export interface DayActivity {
  date: string;
  hasIn: boolean;
  hasOut: boolean;
}
