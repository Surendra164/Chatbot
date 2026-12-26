import test from "node:test";
import assert from "node:assert/strict";
import { isModelInCatalogue } from "../service/modelCatalogService.js";

test("model validation only accepts an exact ID from the available catalogue", () => {
  const models = [
    { id: "openai/model-one", name: "Model One" },
    { id: "anthropic/model-two", name: "Model Two" },
  ];

  assert.equal(isModelInCatalogue("openai/model-one", models), true);
  assert.equal(isModelInCatalogue("anthropic/model-two", models), true);
  assert.equal(isModelInCatalogue("openai/not-available", models), false);
  assert.equal(isModelInCatalogue(" openai/model-one ", models), false);
  assert.equal(isModelInCatalogue("", models), false);
  assert.equal(isModelInCatalogue(23, models), false);
  assert.equal(isModelInCatalogue("x".repeat(201), models), false);
  assert.equal(isModelInCatalogue("openai/model-one", null), false);
});
