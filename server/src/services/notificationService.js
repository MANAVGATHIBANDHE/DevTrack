import Notification from "../models/Notification.js";
import User from "../models/User.js";

// Create a notification without allowing notification failures
// to interrupt the primary project, task, or issue operation.
export const createNotification = async ({
  recipient,
  type,
  title,
  message,
  resourceType,
  resourceId = null,
}) => {
  try {
    // Load the recipient's saved notification preferences.
    const user = await User.findById(recipient).select(
      "preferences.notifications",
    );

    if (!user) {
      return null;
    }

    const notificationPreferences = user.preferences?.notifications;

    // Respect the global notification setting.
    if (notificationPreferences?.enabled === false) {
      return null;
    }

    // Resource types are singular; preference keys are plural.
    const preferenceKey = `${resourceType}s`;

    // Respect the individual category preference.
    if (notificationPreferences?.[preferenceKey] === false) {
      return null;
    }

    return await Notification.create({
      recipient,
      type,
      title,
      message,
      resourceType,
      resourceId,
    });
  } catch (error) {
    console.error("Notification creation failed:", error.message);
    return null;
  }
};
