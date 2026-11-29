"use client";
import { Suspense } from "react";
import Page from "@/components/pages/reports";

export default function Route() {
  return <Suspense><Page /></Suspense>;
}
