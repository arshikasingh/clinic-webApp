import { useEffect, useState } from "react";
import { Stethoscope } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api";

export default function Doctors() {
  const [docs, setDocs] = useState([]);
  useEffect(() => {
    api.get("/users", { params: { role: "doctor" } }).then((r) => setDocs(r.data));
  }, []);
  return (
    <div className="space-y-6" data-testid="doctors-page">
      <div>
        <p className="eyebrow">Team</p>
        <h1 className="font-display text-2xl font-bold sm:text-3xl">Doctors</h1>
        <p className="text-sm text-muted-foreground">Doctors registered in your clinic workspace.</p>
      </div>

      {docs.length === 0 ? (
        <Card><CardContent className="p-10 text-center text-sm text-muted-foreground">No doctors yet. Add doctors from Staff & Roles.</CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {docs.map((d) => (
            <Card key={d.id} className="transition-transform hover:-translate-y-1" data-testid={`doctor-${d.id}`}>
              <CardContent className="p-6">
                <div className="flex items-start gap-3">
                  <div className="grid h-12 w-12 place-items-center rounded-md bg-primary/10 text-primary">
                    <Stethoscope className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-display text-lg font-bold">{d.name}</p>
                    <p className="text-sm text-muted-foreground">{d.specialization || "General"}</p>
                  </div>
                </div>
                <div className="mt-4 space-y-1 text-sm">
                  <p className="truncate">{d.email}</p>
                  {d.phone && <p className="text-muted-foreground">{d.phone}</p>}
                </div>
                <Badge variant="secondary" className="mt-3 capitalize">{d.role}</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
