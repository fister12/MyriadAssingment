import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { signToken, setAuthCookie } from "@/lib/auth";
import { registerSchema } from "@/lib/validation";
import { successResponse, errorResponse } from "@/lib/api-response";
import { encrypt } from "@/lib/encryption";
import User from "@/models/User";
import { ZodError } from "zod";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate input
    const validated = registerSchema.parse(body);

    await connectDB();

    // Check if user already exists
    const existingUser = await User.findOne({ email: validated.email });
    if (existingUser) {
      return errorResponse("An account with this email already exists", 409);
    }

    // Create user (password is hashed via pre-save hook)
    const user = await User.create({
      name: validated.name,
      email: validated.email,
      password: validated.password,
    });

    // Generate JWT token
    const token = await signToken({
      userId: user._id.toString(),
      email: user.email,
    });

    // Set HTTP-only cookie
    await setAuthCookie(token);

    // Return encrypted sensitive fields in response
    return successResponse(
      {
        user: {
          id: user._id.toString(),
          name: user.name,
          email: encrypt(user.email), // Encrypt email in response
          createdAt: user.createdAt,
        },
      },
      201
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return errorResponse("Validation failed", 422, error.issues);
    }
    console.error("Registration error:", error);
    return errorResponse("Internal server error", 500);
  }
}
