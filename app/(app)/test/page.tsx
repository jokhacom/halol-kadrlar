"use client";
import { Suspense } from "react";
import Page from "@/components/pages/take-test";

export default function Route() {
  return <Suspense><Page /></Suspense>;
}
