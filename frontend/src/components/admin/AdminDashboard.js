import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "@/lib/api";
import { Loader2, ArrowLeft, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import AdminStatCards from "@/components/admin/AdminStatCards";
import ActivityChart from "@/components/admin/ActivityChart";
import SignupsChart from "@/components/admin/SignupsChart";
import ScoreDistribution from "@/components/admin/ScoreDistribution";
import SubjectBreakdown from "@/components/admin/SubjectBreakdown";
import WeakestTopicsPlatform from "@/components/admin/WeakestTopicsPlatform";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get("/admin/analytics")
      .then((res) => setData(res.data))
      .catch((err) => toast.error(err.response?.data?.detail || "Failed to load analytics"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-background" data-testid="admin-dashboard">
      <header className="sticky top-0 z-10 border-b bg-background/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 md:px-8 py-3 flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 rounded-xl text-xs font-semibold"
            onClick={() => navigate("/")}
            data-testid="admin-back-btn"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to app
          </Button>
          <div className="flex items-center gap-2 ml-auto">
            <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-primary bg-accent px-2.5 py-1 rounded-lg">
              <ShieldCheck className="h-3.5 w-3.5" /> Admin
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 md:px-8 py-8">
        <div className="mb-8 animate-fade-in-up">
          <h1 className="font-display text-2xl font-bold tracking-tight">Analytics</h1>
          <p className="text-sm text-muted-foreground mt-1">Platform-wide usage, performance, and learning insights.</p>
        </div>

        {loading && (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}

        {!loading && data && (
          <div className="space-y-6 stagger-children">
            <AdminStatCards totals={data.totals} />
            <ActivityChart dailyActivity={data.daily_activity} />
            <div className="grid lg:grid-cols-2 gap-6">
              <SignupsChart dailyActivity={data.daily_activity} />
              <ScoreDistribution distribution={data.score_distribution || []} />
            </div>
            <div className="grid lg:grid-cols-2 gap-6">
              <SubjectBreakdown subjects={data.subject_breakdown} />
              <WeakestTopicsPlatform topics={data.weakest_topics} />
            </div>
          </div>
        )}

        {!loading && !data && (
          <p className="text-sm text-muted-foreground text-center py-24" data-testid="admin-error">
            Couldn't load analytics — try refreshing.
          </p>
        )}
      </main>
    </div>
  );
}
