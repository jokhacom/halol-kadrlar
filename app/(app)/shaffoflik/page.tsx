"use client";
import { Suspense } from "react";
import Page from "@/components/pages/audit";

export default function Route() {
  return <Suspense><Page /></Suspense>;
}
