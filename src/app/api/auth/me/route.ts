import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api-response";
import User from "@/models/User";

export async function GET() {
  try {
    const payload = await getCurrentUser();
    if (!payload) {
      return errorResponse("Not authenticated", 401);
    }

    await connectDB();

    const user = await User.findById(payload.userId);
    if (!user) {
      return errorResponse("User not found", 404);
    }

    return successResponse({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error("Get current user error:", error);
    return errorResponse("Internal server error", 500);
  }
}
