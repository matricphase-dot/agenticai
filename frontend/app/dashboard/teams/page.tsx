"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { teamsApi } from "@/lib/api";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Users2, UserPlus, Shield, ArrowRight } from "lucide-react";

export default function TeamsPage() {
  const [teams, setTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    teamsApi.list()
      .then((res) => {
        if (res.success) setTeams(res.data || []);
        else setError(res.message || "Failed to load teams");
      })
      .catch(() => setError("Failed to load teams"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-6 space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Teams</h1>
          <p className="text-zinc-400 text-sm mt-1">
            Collaborate on agent deployments and shared infrastructure.
          </p>
        </div>
        <Link href="/dashboard/teams/create">
          <Button className="gap-2 bg-purple-600 hover:bg-purple-500 text-white">
            <UserPlus className="w-4 h-4" /> Create Team
          </Button>
        </Link>
      </div>

      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {loading ? (
            <div className="h-40 rounded-xl bg-[#111111] border border-[#1E1E1E] animate-pulse" />
          ) : teams.length === 0 ? (
            <Card className="bg-[#111111] border-[#1E1E1E] p-10 text-center space-y-3">
              <Users2 className="w-10 h-10 text-purple-400 mx-auto" />
              <h3 className="text-white font-semibold">No teams yet</h3>
              <p className="text-zinc-400 text-sm">
                Create a team to collaborate on agents and manage role-based access.
              </p>
              <div className="pt-2">
                <Link href="/dashboard/teams/create">
                  <Button className="bg-purple-600 hover:bg-purple-500 text-white">
                    Create Your First Team
                  </Button>
                </Link>
              </div>
            </Card>
          ) : (
            teams.map((team) => (
              <Link key={team.id} href={`/dashboard/teams/${team.id}`} className="block">
                <Card className="bg-[#111111] border-[#1E1E1E] hover:border-purple-500/40 transition p-5 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-3">
                      <h3 className="text-white font-semibold text-lg">{team.name}</h3>
                      <Badge variant="outline" className="text-xs">
                        {team._count?.members ?? team.members?.length ?? 1} members
                      </Badge>
                    </div>
                    <p className="text-zinc-400 text-sm mt-1">
                      {team.description || "No description provided."}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-zinc-400" />
                </Card>
              </Link>
            ))
          )}
        </div>

        <aside className="space-y-6">
          <Card className="bg-[#111111] border-[#1E1E1E]">
            <CardHeader>
              <CardTitle className="text-lg text-white">Team Roles</CardTitle>
              <CardDescription>Role-based access control (RBAC).</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { role: "OWNER", desc: "Full team & billing access" },
                { role: "ADMIN", desc: "Manage members & secrets" },
                { role: "MEMBER", desc: "Deploy & edit agents" },
                { role: "VIEWER", desc: "Monitor & inspect logs" },
              ].map((r, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Shield className="w-4 h-4 text-purple-400" />
                  <div>
                    <p className="text-xs font-bold text-white">{r.role}</p>
                    <p className="text-[11px] text-zinc-400">{r.desc}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
