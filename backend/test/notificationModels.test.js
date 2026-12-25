import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import Notification from "../src/models/Notification.js";
import NotificationPreference from "../src/models/NotificationPreference.js";

test("notification schema restricts event types and validates notification records", () => {
  const user = new mongoose.Types.ObjectId();
  const valid = new Notification({
    user,
    eventKey: "chain-tx:97:0x" + "a".repeat(64) + ":stake",
    type: "transaction",
    title: "Stake confirmed",
    message: "Your APM position was confirmed on BNB Chain.",
    href: "/market/0x" + "b".repeat(40)
  });
  assert.equal(valid.validateSync(), undefined);

  const invalid = new Notification({
    user,
    eventKey: "bad",
    type: "unknown",
    title: "Bad",
    message: "Bad event",
    href: "/market/0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
  });
  const error = invalid.validateSync();
  assert.ok(error?.errors?.type);
});

test("notification event keys are unique per user and feed queries have a supporting index", () => {
  const indexes = Notification.schema.indexes();
  assert.ok(indexes.some(([fields, options]) =>
    fields.user === 1 && fields.eventKey === 1 && options.unique === true
  ));
  assert.ok(indexes.some(([fields]) =>
    fields.user === 1 && fields.readAt === 1 && fields.createdAt === -1
  ));
});

test("notification preference defaults enable each supported in-app category", () => {
  const preference = new NotificationPreference({ user: new mongoose.Types.ObjectId() });
  assert.equal(preference.commodityPrice, true);
  assert.equal(preference.marketUpdates, true);
  assert.equal(preference.transactions, true);
  assert.equal(preference.security, true);
  assert.equal(preference.validateSync(), undefined);
});
