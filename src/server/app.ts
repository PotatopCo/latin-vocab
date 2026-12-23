import { reviews } from "./reviews.ts";
import express from "express";
import { validate } from "../shared/vocabulary.ts";
import type { openLibrary } from "./library.ts";

export function createApp(
  library: ReturnType<typeof openLibrary>,
  changed: () => void,
) {
  const app = express();
  app.use(
    "/api",
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      if (
        req.hostname !== "127.0.0.1" ||
        (req.headers.origin &&
          req.headers.origin !== "http://" + req.headers.host)
      )
        return res.sendStatus(403);
      next();
    },
    express.json(),
  );
  app.get("/api/health", (_, res) => res.json({ app: "Folia" }));
  app.get("/api/entries", (_, res) => res.json(library.all()));
  const save: express.RequestHandler = (req, res) => {
    let word;
    try {
      word = validate(req.body);
    } catch (error) {
      return res.status(400).json({ message: (error as Error).message });
    }
    const saved = library.save(
      word,
      req.method === "POST" ? undefined : Number(req.params.id),
    );
    if (!saved) return res.sendStatus(404);
    changed();
    res.json(saved);
  };
  app.post("/api/entries", save);
  app.put("/api/entries/:id", save);
  const history = reviews(library);
  app.get("/api/stats", (_, res) => res.json(history.stats()));
  app.get("/api/activity", (_, res) => res.json(history.activity()));
  app.post("/api/reviews", (req, res) => {
    const outcome = history.submit(req.body);
    if (!outcome) return res.sendStatus(400);
    if (outcome.fresh) changed();
    res.json({ result: outcome.result, stats: history.stats() });
  });
  return app;
}
