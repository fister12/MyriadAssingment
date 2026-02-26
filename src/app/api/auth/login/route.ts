import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { signToken, setAuthCookie } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import { successResponse, errorResponse } from "@/lib/api-response";
import { encrypt } from "@/lib/encryption";
import User from "@/models/User";
import { ZodError } from "zod";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate input
    const validated = loginSchema.parse(body);

    await connectDB();

    // Find user with password field included
    const user = await User.findOne({ email: validated.email }).select("+password");
    if (!user) {
      return errorResponse("Invalid email or password", 401);
    }

    // Compare password
    const isPasswordValid = await user.comparePassword(validated.password);
    if (!isPasswordValid) {
      return errorResponse("Invalid email or password", 401);
    }

    // Generate JWT token
    const token = await signToken({
      userId: user._id.toString(),
      email: user.email,
    });

    // Set HTTP-only cookie
    await setAuthCookie(token);

    return successResponse({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: encrypt(user.email), // Encrypt email in response
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return errorResponse("Validation failed", 422, error.issues);
    }
    console.error("Login error:", error);
    return errorResponse("Internal server error", 500);
  }
}
