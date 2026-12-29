import mongoose from "mongoose";

const preferencesSchema = new mongoose.Schema(
  {
    theme: {
      type: String,
      enum: ["system", "light", "dark"],
      default: "system",
    },

    notifications: {
      enabled: {
        type: Boolean,
        default: true,
      },

      projects: {
        type: Boolean,
        default: true,
      },

      tasks: {
        type: Boolean,
        default: true,
      },

      issues: {
        type: Boolean,
        default: true,
      },
    },
  },
  {
    _id: false,
  },
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: 2,
      maxlength: 50,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },

    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },

    preferences: {
      type: preferencesSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
  },
);

const User = mongoose.model("User", userSchema);

export default User;
