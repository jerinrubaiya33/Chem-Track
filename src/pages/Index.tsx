import { useState, useCallback, useEffect, useRef } from "react";
import { Package, Search } from "lucide-react";
import TrackingCalendar from "@/components/TrackingCalendar";
import StockChart from "@/components/StockChart";
import ChemicalSummaryTable from "@/components/ChemicalSummaryTable";
import ChemicalEditableTable from "@/components/ChemicalEditableTable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import {
  getCloudSyncState,
  initCloudSync,
  resetAllData,
  subscribeCloudSyncState,
  type CloudSyncState,
} from "@/lib/storage";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const Index = () => {
  const getEditUnlockState = () => {
    try {
      return localStorage.getItem("stockflow_edit_unlocked") === "true";
    } catch {
      return false;
    }
  };
  const setEditUnlockState = (value: boolean) => {
    try {
      if (value) {
        localStorage.setItem("stockflow_edit_unlocked", "true");
      } else {
        localStorage.removeItem("stockflow_edit_unlocked");
      }
    } catch {
      // Ignore when browser storage is unavailable.
    }
  };

  const [refreshKey, setRefreshKey] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const [summaryFlash, setSummaryFlash] = useState(false);
  const [editTokenInput, setEditTokenInput] = useState("");
  const [isEditUnlocked, setIsEditUnlocked] = useState(getEditUnlockState);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [cloudSyncState, setCloudSyncState] = useState<CloudSyncState>(() => getCloudSyncState());
  const summarySectionRef = useRef<HTMLDivElement>(null);
  const hadCloudErrorRef = useRef(false);
  const configuredEditToken = import.meta.env.VITE_EDIT_TOKEN;
  const handleUpdate = useCallback(() => setRefreshKey(k => k + 1), []);
  const hasSearchTerm = searchTerm.trim().length > 0;

  useEffect(() => {
    if (!hasSearchTerm || !summarySectionRef.current) return;

    const top = summarySectionRef.current.getBoundingClientRect().top + window.scrollY - 90;
    window.scrollTo({ top, behavior: "smooth" });
    setSummaryFlash(true);

    const timer = window.setTimeout(() => setSummaryFlash(false), 1200);
    return () => window.clearTimeout(timer);
  }, [searchTerm, hasSearchTerm]);

  useEffect(() => {
    return subscribeCloudSyncState((state) => {
      setCloudSyncState(state);

      if (state.status === "error") {
        hadCloudErrorRef.current = true;
        toast({
          title: "Cloud sync failed",
          description: state.message ?? "Data is saving locally in this browser only.",
          variant: "destructive",
        });
        return;
      }

      if (state.status === "ready" && hadCloudErrorRef.current) {
        hadCloudErrorRef.current = false;
        toast({
          title: "Cloud sync restored",
          description: "Changes are syncing to Firebase again.",
        });
      }
    });
  }, []);

  useEffect(() => {
    let isMounted = true;
    void initCloudSync().finally(() => {
      if (isMounted) {
        handleUpdate();
      }
    });
    return () => {
      isMounted = false;
    };
  }, [handleUpdate]);

  const handleUnlockEdit = () => {
    if (!configuredEditToken) {
      toast({
        title: "Edit token is not configured",
        description: "Set VITE_EDIT_TOKEN in your environment to enable edit access.",
        variant: "destructive",
      });
      return;
    }

    if (editTokenInput === configuredEditToken) {
      setIsEditUnlocked(true);
      setEditUnlockState(true);
      setEditTokenInput("");
      toast({ title: "Edit access granted" });
      return;
    }

    toast({ title: "Invalid edit token", variant: "destructive" });
  };

  const handleLockEdit = () => {
    setIsEditUnlocked(false);
    setEditUnlockState(false);
    toast({ title: "Edit access locked" });
  };

  const handleStartOver = () => {
    resetAllData();
    setIsEditUnlocked(false);
    setEditTokenInput("");
    setSearchTerm("");
    setSummaryFlash(false);
    setEditUnlockState(false);
    handleUpdate();
    toast({ title: "All previous data has been deleted" });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border sticky top-0 bg-background/95 backdrop-blur z-10">
        <div className="container max-w-6xl mx-auto flex items-center justify-between h-14 px-4">
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            <span className="font-display font-bold text-sm">StockFlow Chemicals</span>
            <button
              type="button"
              aria-label="Toggle search"
              className="sm:hidden inline-flex items-center justify-center h-8 w-8 rounded-md border border-border bg-background ml-20"
              onClick={() => setIsMobileSearchOpen((prev) => !prev)}
            >
              <Search className="h-4 w-4 " />
            </button>
          </div>
          <div className="hidden sm:flex items-center w-full max-w-xs ml-6">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                placeholder="Search chemicals..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-background pl-9 pr-3 text-sm outline-none ring-offset-background focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
          </div>
        </div>
        {isMobileSearchOpen && (
          <div className="sm:hidden container max-w-6xl mx-auto px-4 pb-3">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                placeholder="Search chemicals..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-background pl-9 pr-3 text-sm outline-none ring-offset-background focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
          </div>
        )}
      </header>

      {/* Main */}
      <main className="container max-w-6xl mx-auto px-4 py-8 space-y-10">
        {/* Hero + Calendar side by side */}
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-8">
          <div className="flex-1 ">
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-tight mt-8 sm:mt-32 ">
              Shoe Chemical Storage<br />Management Dashboard
            </h1>
            <p className="mt-3 -muted-foreground max-w-lg text-base leading-relaxed">
              Track chemical stock movement (IN / OUT), current balance, and
              historical usage with date-wise records.
            </p>
          </div>
          <div className="lg:-translate-x-8">
            <TrackingCalendar refreshKey={refreshKey} />
          </div>
        </div>

        {/* Read-only summary table */}
        <div ref={summarySectionRef}>
          <ChemicalSummaryTable
            refreshKey={refreshKey}
            searchTerm={searchTerm}
            flash={summaryFlash}
          />
        </div>

        {/* Chart */}
        <StockChart refreshKey={refreshKey} />

        {/* Editable table */}
        <section className="space-y-4">
          <div className="rounded-lg border border-border p-4 bg-card">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold">Edit Access</h3>
                <p className="text-sm text-muted-foreground">
                  Everyone can view this dashboard. Editing requires an authentication token.
                </p>
              </div>
              {isEditUnlocked ? (
                <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                  <Button variant="outline" onClick={handleLockEdit}>
                    Lock Editing
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive">Start Over New</Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                          All previous chemical and transaction data will be permanently deleted.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>No, Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          onClick={handleStartOver}
                        >
                          Yes, I Agree
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                  <Input
                    type="password"
                    value={editTokenInput}
                    onChange={(e) => setEditTokenInput(e.target.value)}
                    placeholder="Enter edit token"
                    className="sm:w-64"
                  />
                  <Button onClick={handleUnlockEdit}>Unlock Editing</Button>
                </div>
              )}
            </div>
            <p className={`mt-3 text-xs ${cloudSyncState.status === "error" ? "text-destructive" : "text-muted-foreground"}`}>
              {cloudSyncState.status === "ready"
                ? "Cloud sync is active. Changes should be available in incognito or another device after loading."
                : cloudSyncState.status === "error"
                  ? `Cloud sync error: ${cloudSyncState.message ?? "Data is saving locally only."}`
                  : "Cloud sync is not configured. Data stays in this browser profile only."}
            </p>
          </div>

          {isEditUnlocked ? (
            <ChemicalEditableTable refreshKey={refreshKey} onUpdate={handleUpdate} />
          ) : (
            <div className="rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground bg-card">
              Edit section is locked. Enter the edit token above to add chemicals or update stock IN/OUT.
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default Index;
