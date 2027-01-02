/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as accounts from "../accounts.js";
import type * as admin from "../admin.js";
import type * as advocates from "../advocates.js";
import type * as auth from "../auth.js";
import type * as backups from "../backups.js";
import type * as barVerification from "../barVerification.js";
import type * as billing from "../billing.js";
import type * as bookingMessages from "../bookingMessages.js";
import type * as chat from "../chat.js";
import type * as citizen from "../citizen.js";
import type * as citizenCases from "../citizenCases.js";
import type * as contact from "../contact.js";
import type * as crm from "../crm.js";
import type * as crons from "../crons.js";
import type * as drafting from "../drafting.js";
import type * as firmAdmin from "../firmAdmin.js";
import type * as firms from "../firms.js";
import type * as http from "../http.js";
import type * as ingest from "../ingest.js";
import type * as ingestBulk from "../ingestBulk.js";
import type * as intake from "../intake.js";
import type * as lawyerAssistant from "../lawyerAssistant.js";
import type * as legalIntel from "../legalIntel.js";
import type * as lib_authPolicy from "../lib/authPolicy.js";
import type * as lib_barCheck from "../lib/barCheck.js";
import type * as lib_chunk from "../lib/chunk.js";
import type * as lib_citation from "../lib/citation.js";
import type * as lib_clean from "../lib/clean.js";
import type * as lib_constants from "../lib/constants.js";
import type * as lib_demoData from "../lib/demoData.js";
import type * as lib_docClassifier from "../lib/docClassifier.js";
import type * as lib_embeddings from "../lib/embeddings.js";
import type * as lib_hash from "../lib/hash.js";
import type * as lib_legalNlp from "../lib/legalNlp.js";
import type * as lib_llm from "../lib/llm.js";
import type * as lib_otp from "../lib/otp.js";
import type * as lib_passwordActionVerify from "../lib/passwordActionVerify.js";
import type * as lib_passwordCrypto from "../lib/passwordCrypto.js";
import type * as lib_pii from "../lib/pii.js";
import type * as lib_plans from "../lib/plans.js";
import type * as lib_publicDiscovery from "../lib/publicDiscovery.js";
import type * as lib_sanitizeReply from "../lib/sanitizeReply.js";
import type * as lib_taxonomy from "../lib/taxonomy.js";
import type * as lib_text from "../lib/text.js";
import type * as marketplace from "../marketplace.js";
import type * as model_access from "../model/access.js";
import type * as model_corpus from "../model/corpus.js";
import type * as nodeScrypt from "../nodeScrypt.js";
import type * as notifications from "../notifications.js";
import type * as ocrQueue from "../ocrQueue.js";
import type * as practice from "../practice.js";
import type * as publicDiscovery from "../publicDiscovery.js";
import type * as rateLimits from "../rateLimits.js";
import type * as razorpay from "../razorpay.js";
import type * as research from "../research.js";
import type * as security from "../security.js";
import type * as seed from "../seed.js";
import type * as summarizer from "../summarizer.js";
import type * as updates from "../updates.js";
import type * as verify from "../verify.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  accounts: typeof accounts;
  admin: typeof admin;
  advocates: typeof advocates;
  auth: typeof auth;
  backups: typeof backups;
  barVerification: typeof barVerification;
  billing: typeof billing;
  bookingMessages: typeof bookingMessages;
  chat: typeof chat;
  citizen: typeof citizen;
  citizenCases: typeof citizenCases;
  contact: typeof contact;
  crm: typeof crm;
  crons: typeof crons;
  drafting: typeof drafting;
  firmAdmin: typeof firmAdmin;
  firms: typeof firms;
  http: typeof http;
  ingest: typeof ingest;
  ingestBulk: typeof ingestBulk;
  intake: typeof intake;
  lawyerAssistant: typeof lawyerAssistant;
  legalIntel: typeof legalIntel;
  "lib/authPolicy": typeof lib_authPolicy;
  "lib/barCheck": typeof lib_barCheck;
  "lib/chunk": typeof lib_chunk;
  "lib/citation": typeof lib_citation;
  "lib/clean": typeof lib_clean;
  "lib/constants": typeof lib_constants;
  "lib/demoData": typeof lib_demoData;
  "lib/docClassifier": typeof lib_docClassifier;
  "lib/embeddings": typeof lib_embeddings;
  "lib/hash": typeof lib_hash;
  "lib/legalNlp": typeof lib_legalNlp;
  "lib/llm": typeof lib_llm;
  "lib/otp": typeof lib_otp;
  "lib/passwordActionVerify": typeof lib_passwordActionVerify;
  "lib/passwordCrypto": typeof lib_passwordCrypto;
  "lib/pii": typeof lib_pii;
  "lib/plans": typeof lib_plans;
  "lib/publicDiscovery": typeof lib_publicDiscovery;
  "lib/sanitizeReply": typeof lib_sanitizeReply;
  "lib/taxonomy": typeof lib_taxonomy;
  "lib/text": typeof lib_text;
  marketplace: typeof marketplace;
  "model/access": typeof model_access;
  "model/corpus": typeof model_corpus;
  nodeScrypt: typeof nodeScrypt;
  notifications: typeof notifications;
  ocrQueue: typeof ocrQueue;
  practice: typeof practice;
  publicDiscovery: typeof publicDiscovery;
  rateLimits: typeof rateLimits;
  razorpay: typeof razorpay;
  research: typeof research;
  security: typeof security;
  seed: typeof seed;
  summarizer: typeof summarizer;
  updates: typeof updates;
  verify: typeof verify;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
