// import { useMemo } from "react";
// import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
// import { getTransactions } from "@/lib/storage";

// interface StockChartProps {
//   refreshKey: number;
// }

// export default function StockChart({ refreshKey }: StockChartProps) {
//   const data = useMemo(() => {
//     const txs = getTransactions();
//     const now = new Date();
//     const year = now.getFullYear();
//     const month = now.getMonth();
//     const daysInMonth = new Date(year, month + 1, 0).getDate();

//     const result = [];
//     for (let d = 1; d <= daysInMonth; d++) {
//       const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
//       const dayTxs = txs.filter(t => t.date === dateStr);
//       result.push({
//         date: d,
//         stockIn: dayTxs.filter(t => t.type === "in").reduce((s, t) => s + t.quantity, 0),
//         stockOut: dayTxs.filter(t => t.type === "out").reduce((s, t) => s + t.quantity, 0),
//       });
//     }
//     return result;
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [refreshKey]);

//   return (
//     <div className="rounded-lg border border-border p-6">
//       <h2 className="font-display text-xl font-bold mb-1">Monthly Stock Movement</h2>
//       <div className="flex items-center gap-5 text-sm mb-4">
//         <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-stock-in" /> Stock In</span>
//         <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-stock-out" /> Stock Out</span>
//       </div>
//       <div className="overflow-x-auto sm:overflow-visible">
//         <div className="-ml-6 h-64 w-[860px] min-w-[860px] sm:ml-0 sm:w-full sm:min-w-0 ">
//           <ResponsiveContainer width="100%" height="100%">
//             <LineChart data={data}>
//               <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
//               <XAxis
//                 dataKey="date"
//                 tick={{ fontSize: 11 }}
//                 stroke="hsl(var(--muted-foreground))"
//                 tickFormatter={(value: number) => (value % 2 === 0 || value === 31 ? String(value) : "")}
//               />
//               <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
//               <Tooltip
//                 contentStyle={{
//                   background: "hsl(var(--card))",
//                   border: "1px solid hsl(var(--border))",
//                   borderRadius: "8px",
//                   fontSize: "12px",
//                 }}
//               />
//               <Line type="monotone" dataKey="stockIn" stroke="hsl(var(--stock-in))" strokeWidth={3} dot={false} name="Stock In" />
//               <Line type="monotone" dataKey="stockOut" stroke="hsl(var(--stock-out))" strokeWidth={3} dot={false} name="Stock Out" />
//             </LineChart>
//           </ResponsiveContainer>
//         </div>
//       </div>
//     </div>
//   );
// }











import { useMemo, useRef } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { getTransactions } from "@/lib/storage";

interface StockChartProps {
  refreshKey: number;
}

export default function StockChart({ refreshKey }: StockChartProps) {
  const chartScrollRef = useRef<HTMLDivElement>(null);
  const barScrollRef = useRef<HTMLDivElement>(null);

  const syncScroll = (from: HTMLDivElement | null, to: HTMLDivElement | null) => {
    if (!from || !to) return;
    if (to.scrollLeft !== from.scrollLeft) {
      to.scrollLeft = from.scrollLeft;
    }
  };

  const data = useMemo(() => {
    const txs = getTransactions();
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const result = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const dayTxs = txs.filter(t => t.date === dateStr);
      result.push({
        date: d,
        stockIn: dayTxs.filter(t => t.type === "in").reduce((s, t) => s + t.quantity, 0),
        stockOut: dayTxs.filter(t => t.type === "out").reduce((s, t) => s + t.quantity, 0),
      });
    }
    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  return (
    <div className="rounded-lg border border-border p-6">
      <h2 className="font-display text-xl font-bold mb-1">Monthly Stock Movement</h2>
      <div className="flex items-center gap-5 text-sm mb-4">
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-stock-in" /> Stock In</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-stock-out" /> Stock Out</span>
      </div>
      <div
        ref={chartScrollRef}
        onScroll={() => syncScroll(chartScrollRef.current, barScrollRef.current)}
        className="overflow-x-auto sm:overflow-visible"
      >
        <div className="-ml-6 h-64 w-[860px] min-w-[860px] sm:ml-0 sm:w-full sm:min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11 }}
                stroke="hsl(var(--muted-foreground))"
                tickFormatter={(value: number) => (value % 2 === 0 || value === 31 ? String(value) : "")}
              />
              <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              />
              <Line type="monotone" dataKey="stockIn" stroke="hsl(var(--stock-in))" strokeWidth={3} dot={false} name="Stock In" />
              <Line type="monotone" dataKey="stockOut" stroke="hsl(var(--stock-out))" strokeWidth={3} dot={false} name="Stock Out" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div
        ref={barScrollRef}
        onScroll={() => syncScroll(barScrollRef.current, chartScrollRef.current)}
        className="-mb-6 h-1 -ml-6 overflow-x-auto overflow-y-hidden sm:hidden [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-muted-foreground/50 [&::-webkit-scrollbar-track]:bg-muted/40"
      >
        <div className="h-px w-[860px] min-w-[860px]" />
      </div>
    </div>
  );
}
