import { NextResponse } from "next/server";

type ErrorResponse = {
  success: false;
  error: string;
  details?: unknown;
};

type SuccessResponse<T> = {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
};

export function successResponse<T>(
  data: T,
  status: number = 200,
  meta?: Record<string, unknown>
): NextResponse<SuccessResponse<T>> {
  const body: SuccessResponse<T> = { success: true, data };
  if (meta) body.meta = meta;
  return NextResponse.json(body, { status });
}

export function errorResponse(
  error: string,
  status: number = 400,
  details?: unknown
): NextResponse<ErrorResponse> {
  const body: ErrorResponse = { success: false, error };
  if (details) body.details = details;
  return NextResponse.json(body, { status });
}
