import { useState } from "react";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Minus, Trash2, PlusCircle } from "lucide-react";
import { getChemicals, saveChemicals, getChemicalBalance, saveTransaction } from "@/lib/storage";
import { Chemical, StockTransaction } from "@/types/chemical";
import { toast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

interface ChemicalTableProps {
  refreshKey: number;
  onUpdate: () => void;
}

export default function ChemicalTable({ refreshKey, onUpdate }: ChemicalTableProps) {
  const chemicals = getChemicals();
  const [inValues, setInValues] = useState<Record<string, string>>({});
  const [outValues, setOutValues] = useState<Record<string, string>>({});
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUnit, setNewUnit] = useState("L");
  const [newStock, setNewStock] = useState("0");

  const handleStockIn = (chem: Chemical) => {
    const qty = Number(inValues[chem.id]);
    if (!qty || qty <= 0) return;
    const tx: StockTransaction = {
      id: crypto.randomUUID(),
      chemicalId: chem.id,
      date: format(new Date(), "yyyy-MM-dd"),
      type: "in",
      quantity: qty,
      timestamp: Date.now(),
    };
    saveTransaction(tx);
    setInValues(prev => ({ ...prev, [chem.id]: "" }));
    toast({ title: `+${qty} ${chem.unit} of ${chem.name} added` });
    onUpdate();
  };

  const handleStockOut = (chem: Chemical) => {
    const qty = Number(outValues[chem.id]);
    if (!qty || qty <= 0) return;
    const balance = getChemicalBalance(chem.id);
    if (qty > balance.balance) {
      toast({ title: "Not enough stock!", variant: "destructive" });
      return;
    }
    const tx: StockTransaction = {
      id: crypto.randomUUID(),
      chemicalId: chem.id,
      date: format(new Date(), "yyyy-MM-dd"),
      type: "out",
      quantity: qty,
      timestamp: Date.now(),
    };
    saveTransaction(tx);
    setOutValues(prev => ({ ...prev, [chem.id]: "" }));
    toast({ title: `-${qty} ${chem.unit} of ${chem.name} issued` });
    onUpdate();
  };

  const handleDelete = (id: string) => {
    const updated = chemicals.filter(c => c.id !== id);
    saveChemicals(updated);
    onUpdate();
  };

  const handleAdd = () => {
    if (!newName.trim()) return;
    const chem: Chemical = {
      id: crypto.randomUUID(),
      name: newName.trim(),
      unit: newUnit,
      openingStock: Number(newStock) || 0,
    };
    saveChemicals([...chemicals, chem]);
    setNewName("");
    setNewUnit("L");
    setNewStock("0");
    setAddOpen(false);
    onUpdate();
  };

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display text-lg font-semibold">Chemical Inventory</h3>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1">
              <PlusCircle className="h-4 w-4" /> Add Chemical
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle className="font-display">Add New Chemical</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Chemical name" value={newName} onChange={e => setNewName(e.target.value)} />
              <div className="flex gap-2">
                <Input placeholder="Unit (L, Kg)" value={newUnit} onChange={e => setNewUnit(e.target.value)} className="w-24" />
                <Input placeholder="Opening stock" type="number" value={newStock} onChange={e => setNewStock(e.target.value)} />
              </div>
              <Button onClick={handleAdd} className="w-full">Add</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-secondary">
              <th className="text-left p-3 font-display font-semibold">Chemical Name</th>
              <th className="text-center p-3 font-display font-semibold">Opening</th>
              <th className="text-center p-3 font-display font-semibold">Total In</th>
              <th className="text-center p-3 font-display font-semibold">Total Out</th>
              <th className="text-center p-3 font-display font-semibold">Balance</th>
              <th className="text-center p-3 font-display font-semibold">Unit</th>
              <th className="text-center p-3 font-display font-semibold">Stock In</th>
              <th className="text-center p-3 font-display font-semibold">Stock Out</th>
              <th className="text-center p-3 font-display font-semibold w-10"></th>
            </tr>
          </thead>
          <tbody>
            {chemicals.map((chem) => {
              const bal = getChemicalBalance(chem.id);
              return (
                <tr key={chem.id + refreshKey} className="border-t border-border hover:bg-muted/50 transition-colors">
                  <td className="p-3 font-medium">{chem.name}</td>
                  <td className="p-3 text-center">{chem.openingStock}</td>
                  <td className="p-3 text-center font-medium text-stock-in">{bal.totalIn}</td>
                  <td className="p-3 text-center font-medium text-stock-out">{bal.totalOut}</td>
                  <td className="p-3 text-center font-bold">{bal.balance}</td>
                  <td className="p-3 text-center text-muted-foreground">{chem.unit}</td>
                  <td className="p-3">
                    <div className="flex items-center gap-1 justify-center">
                      <Input
                        type="number"
                        min="0"
                        placeholder="0"
                        value={inValues[chem.id] || ""}
                        onChange={e => setInValues(prev => ({ ...prev, [chem.id]: e.target.value }))}
                        className="w-16 h-8 text-center text-xs"
                      />
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-stock-in hover:bg-stock-in/10" onClick={() => handleStockIn(chem)}>
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-1 justify-center">
                      <Input
                        type="number"
                        min="0"
                        placeholder="0"
                        value={outValues[chem.id] || ""}
                        onChange={e => setOutValues(prev => ({ ...prev, [chem.id]: e.target.value }))}
                        className="w-16 h-8 text-center text-xs"
                      />
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-stock-out hover:bg-stock-out/10" onClick={() => handleStockOut(chem)}>
                        <Minus className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                  <td className="p-3 text-center">
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:bg-destructive/10" onClick={() => handleDelete(chem.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
