import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { createTaskSchema, taskQuerySchema } from "@/lib/validation";
import { successResponse, errorResponse } from "@/lib/api-response";
import { encryptFields } from "@/lib/encryption";
import Task from "@/models/Task";
import { ZodError } from "zod";
import mongoose from "mongoose";

// GET /api/tasks — List tasks with pagination, filtering, search
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return errorResponse("Not authenticated", 401);
    }

    const { searchParams } = new URL(request.url);
    const query = taskQuerySchema.parse({
      page: searchParams.get("page") || 1,
      limit: searchParams.get("limit") || 10,
      status: searchParams.get("status") || undefined,
      search: searchParams.get("search") || undefined,
      sortBy: searchParams.get("sortBy") || "createdAt",
      sortOrder: searchParams.get("sortOrder") || "desc",
    });

    await connectDB();

    // Build filter - users can only see their own tasks
    const filter: Record<string, unknown> = {
      userId: new mongoose.Types.ObjectId(user.userId),
    };

    // Filter by status
    if (query.status) {
      filter.status = query.status;
    }

    // Search by title (case-insensitive regex search)
    if (query.search) {
      // Sanitize search input to prevent regex injection
      const sanitized = query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.title = { $regex: sanitized, $options: "i" };
    }

    // Build sort
    const sort: Record<string, 1 | -1> = {
      [query.sortBy]: query.sortOrder === "asc" ? 1 : -1,
    };

    const skip = (query.page - 1) * query.limit;

    // Execute query with pagination
    const [tasks, total] = await Promise.all([
      Task.find(filter).sort(sort).skip(skip).limit(query.limit).lean(),
      Task.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / query.limit);

    // Encrypt description field in each task for response
    const encryptedTasks = tasks.map((task) => {
      const t = {
        id: task._id.toString(),
        title: task.title,
        description: task.description,
        status: task.status,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
      };
      return encryptFields(t, ["description"]);
    });

    return successResponse(encryptedTasks, 200, {
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
        hasNext: query.page < totalPages,
        hasPrev: query.page > 1,
      },
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return errorResponse("Invalid query parameters", 422, error.issues);
    }
    console.error("List tasks error:", error);
    return errorResponse("Internal server error", 500);
  }
}

// POST /api/tasks — Create a new task
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return errorResponse("Not authenticated", 401);
    }

    const body = await request.json();
    const validated = createTaskSchema.parse(body);

    await connectDB();

    const task = await Task.create({
      ...validated,
      userId: new mongoose.Types.ObjectId(user.userId),
    });

    const taskResponse = {
      id: task._id.toString(),
      title: task.title,
      description: task.description,
      status: task.status,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    };

    return successResponse(encryptFields(taskResponse, ["description"]), 201);
  } catch (error) {
    if (error instanceof ZodError) {
      return errorResponse("Validation failed", 422, error.issues);
    }
    console.error("Create task error:", error);
    return errorResponse("Internal server error", 500);
  }
}
