import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { updateTaskSchema } from "@/lib/validation";
import { successResponse, errorResponse } from "@/lib/api-response";
import { encryptFields } from "@/lib/encryption";
import Task from "@/models/Task";
import { ZodError } from "zod";
import mongoose from "mongoose";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/tasks/:id — Get a single task
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return errorResponse("Not authenticated", 401);
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid task ID", 400);
    }

    await connectDB();

    const task = await Task.findOne({
      _id: id,
      userId: new mongoose.Types.ObjectId(user.userId),
    }).lean();

    if (!task) {
      return errorResponse("Task not found", 404);
    }

    const taskResponse = {
      id: task._id.toString(),
      title: task.title,
      description: task.description,
      status: task.status,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    };

    return successResponse(encryptFields(taskResponse, ["description"]));
  } catch (error) {
    console.error("Get task error:", error);
    return errorResponse("Internal server error", 500);
  }
}

// PUT /api/tasks/:id — Update a task
export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return errorResponse("Not authenticated", 401);
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid task ID", 400);
    }

    const body = await request.json();
    const validated = updateTaskSchema.parse(body);

    // Check if there's at least one field to update
    if (Object.keys(validated).length === 0) {
      return errorResponse("No fields to update", 400);
    }

    await connectDB();

    const task = await Task.findOneAndUpdate(
      {
        _id: id,
        userId: new mongoose.Types.ObjectId(user.userId),
      },
      { $set: validated },
      { new: true, runValidators: true }
    ).lean();

    if (!task) {
      return errorResponse("Task not found", 404);
    }

    const taskResponse = {
      id: task._id.toString(),
      title: task.title,
      description: task.description,
      status: task.status,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    };

    return successResponse(encryptFields(taskResponse, ["description"]));
  } catch (error) {
    if (error instanceof ZodError) {
      return errorResponse("Validation failed", 422, error.issues);
    }
    console.error("Update task error:", error);
    return errorResponse("Internal server error", 500);
  }
}

// DELETE /api/tasks/:id — Delete a task
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return errorResponse("Not authenticated", 401);
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid task ID", 400);
    }

    await connectDB();

    const task = await Task.findOneAndDelete({
      _id: id,
      userId: new mongoose.Types.ObjectId(user.userId),
    });

    if (!task) {
      return errorResponse("Task not found", 404);
    }

    return successResponse({ message: "Task deleted successfully" });
  } catch (error) {
    console.error("Delete task error:", error);
    return errorResponse("Internal server error", 500);
  }
}
