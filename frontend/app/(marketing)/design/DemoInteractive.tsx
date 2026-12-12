"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button, Card } from "@/components/ui";

/** Demonstrates the standard enter/exit motion used for panels and results. */
export function DemoInteractive() {
  const [shown, setShown] = useState(true);
  return (
    <div className="space-y-4">
      <Button variant="outline" onClick={() => setShown((v) => !v)} aria-expanded={shown}>
        {shown ? "Hide panel" : "Show panel"}
      </Button>
      <AnimatePresence initial={false}>
        {shown && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            <Card className="max-w-md p-6 text-sm text-ink-muted">
              Panels fade and rise 8px over 200ms. Motion is disabled automatically for users who prefer reduced motion.
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
