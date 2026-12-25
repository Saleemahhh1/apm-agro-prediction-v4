import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { verifyAndNotifyUserTransaction } from "../services/transactionNotifications.js";

const router = Router();
router.use(requireAuth);

router.post("/verify", async (req, res, next) => {
  try {
    const result = await verifyAndNotifyUserTransaction({
      user: req.user,
      transactionHash: req.body?.transactionHash,
      kind: req.body?.kind,
      marketAddress: req.body?.marketAddress
    });
    return res.json(result);
  } catch (error) { next(error); }
});

export default router;
