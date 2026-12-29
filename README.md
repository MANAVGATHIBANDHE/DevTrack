# DevTrack 2.0
### Developer Project, Task & Issue Management System

DevTrack is a full-stack MERN application designed to help developers organize projects, manage tasks, track issues, and monitor their development workflow through a centralized dashboard.

The application provides secure authentication, project and task management, issue tracking, notifications, profile management, and customizable interface preferences.

---

## Screenshots

### Login
![DevTrack Login](docs/screenshots/login.png)

### Registration
![DevTrack Registration](docs/screenshots/register.png)

### Dashboard
![DevTrack Dashboard](docs/screenshots/dashboard.png)

### Projects
![DevTrack Projects](docs/screenshots/projects.png)

### Create Project
![DevTrack Create Project](docs/screenshots/createProject.png)

### Tasks
![DevTrack Tasks](docs/screenshots/tasks.png)

### Issues
![DevTrack Tasks](docs/screenshots/issues.png)

### Settings
![DevTrack Tasks](docs/screenshots/settings.png)

---

## Features

### Authentication and Account Management
- User registration and login.
- Secure password hashing using bcrypt.
- JWT-based authentication.
- Protected application routes and API endpoints.
- View and update profile information.
- Change account password.
- Manage user preferences.

### Dashboard
- Centralized overview of development activities.
- Project statistics and status summaries.
- Recent project information.
- Quick access to application modules.

### Project Management
- Create, view, update, and delete projects.
- Project status management:
  - Planning
  - Active
  - On Hold
  - Completed
- Priority management:
  - Low
  - Medium
  - High
- Optional project due dates.
- Search and filtering.
- User-specific project access.

### Task Management
- Create, view, update, and delete tasks.
- Organize tasks by project.
- Track task status and priority.
- Search and filter tasks.

### Issue Tracking
- Create and manage development issues.
- View individual issues.
- Update issue information.
- Delete issues.
- Track issue status and priority.

### Notifications
- View notifications.
- Check unread notification count.
- Mark individual notifications as read.
- Mark all notifications as read.
- Delete individual notifications or clear notifications.

### Profile and Settings
- Manage profile information.
- Change password.
- Configure application preferences.
- Light, dark, and system theme preferences.
- Notification preferences.

### Interface and Security
- Responsive application layout.
- Shared navigation and layout components.
- Theme-aware interface.
- Form validation.
- Protected backend routes.
- Request rate limiting for authentication.
- HTTP security headers using Helmet.
- CORS configuration.
- Centralized error handling.

---

## Technology Stack

### Frontend
| Technology | Purpose |
|---|---|
| React 19 | User interface |
| Vite 8 | Development server and build tooling |
| React Router 7 | Client-side routing |
| Axios | HTTP requests |
| Lucide React | Icons |
| CSS | Styling and responsive layouts |

### Backend
| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express 5 | REST API |
| MongoDB | Database |
| Mongoose | Object data modeling |
| JSON Web Token | Authentication |
| bcryptjs | Password hashing |
| Zod | Request validation |
| Helmet | HTTP security headers |
| CORS | Cross-origin configuration |
| Morgan | HTTP request logging |
| express-rate-limit | Request rate limiting |

### Testing
| Technology | Purpose |
|---|---|
| Node.js Test Runner | Backend automated tests |
| Supertest | HTTP endpoint testing |
| MongoDB test database | Isolated test data |

---

## Project Structure

```text
DevTrack/
|
|-- client/
|   |-- public/
|   |-- src/
|   |   |-- assets/
|   |   |-- components/
|   |   |   |-- layout/
|   |   |-- context/
|   |   |-- pages/
|   |   |-- routes/
|   |   |-- services/
|   |   |-- styles/
|   |   |-- App.jsx
|   |   |-- App.css
|   |   |-- index.css
|   |   `-- main.jsx
|   |-- .env.example
|   |-- package.json
|   `-- index.html
|
|-- server/
|   |-- src/
|   |   |-- config/
|   |   |-- controllers/
|   |   |-- middleware/
|   |   |-- models/
|   |   |-- routes/
|   |   |-- validators/
|   |   |-- app.js
|   |   `-- server.js
|   |-- .env.example
|   `-- package.json
|
|-- docs/
|   `-- screenshots/
|       |-- login.png
|       |-- register.png
|       |-- dashboard.png
|       |-- projects.png
|       |-- createProject.png
|       `-- tasks.png
|
|-- .gitignore
`-- README.md
```

---

## Prerequisites

Install the following before running the application:

- Node.js and npm.
- MongoDB, either through MongoDB Atlas or a local MongoDB installation.
- Git.
- A code editor such as Visual Studio Code.

---

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/MANAVGATHIBANDHE/DevTrack.git
cd DevTrack
```

### 2. Install backend dependencies

```bash
npm --prefix server install
```

### 3. Install frontend dependencies

```bash
npm --prefix client install
```

### 4. Configure the backend environment

Create a `.env` file inside the `server` directory.

Use `server/.env.example` as the reference:

```env
PORT=5000
CLIENT_URL=http://localhost:5173

MONGODB_URI=mongodb://127.0.0.1:27017/devtrack
MONGODB_TEST_URI=mongodb://127.0.0.1:27017/devtrack_test

JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=1h

NODE_ENV=development
```

Update the MongoDB connection strings according to your local MongoDB installation or MongoDB Atlas configuration.

Use a strong, private JWT secret. Never commit real credentials or environment files to GitHub.

### 5. Configure the frontend environment

Create a `.env` file inside the `client` directory.

Use `client/.env.example` as the reference:

```env
VITE_API_URL=http://localhost:5000/api
```

### 6. Start the backend

Open a terminal in the project root:

```bash
npm --prefix server run dev
```

The backend API runs at:

```text
http://localhost:5000
```

### 7. Start the frontend

Open another terminal in the project root:

```bash
npm --prefix client run dev
```

Open the frontend in your browser:

```text
http://localhost:5173
```

---

## API Documentation

Base URL:

```text
http://localhost:5000/api
```

### Health Check

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Check API and database health |

### Authentication and Profile

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register` | Register a new user |
| POST | `/auth/login` | Authenticate a user |
| GET | `/auth/me` | Get current authenticated user |
| PATCH | `/auth/profile` | Update profile |
| PATCH | `/auth/password` | Change password |
| PATCH | `/auth/preferences` | Update user preferences |

### Projects

| Method | Endpoint | Description |
|---|---|---|
| POST | `/projects` | Create a project |
| GET | `/projects` | Get projects |
| GET | `/projects/dashboard/stats` | Get dashboard statistics |
| GET | `/projects/:projectId` | Get a project |
| PATCH | `/projects/:projectId` | Update a project |
| DELETE | `/projects/:projectId` | Delete a project |

### Tasks

| Method | Endpoint | Description |
|---|---|---|
| POST | `/tasks` | Create a task |
| GET | `/tasks` | Get tasks |
| GET | `/tasks/:taskId` | Get a task |
| PATCH | `/tasks/:taskId` | Update a task |
| DELETE | `/tasks/:taskId` | Delete a task |

### Issues

| Method | Endpoint | Description |
|---|---|---|
| POST | `/issues` | Create an issue |
| GET | `/issues` | Get issues |
| GET | `/issues/:issueId` | Get an issue |
| PATCH | `/issues/:issueId` | Update an issue |
| DELETE | `/issues/:issueId` | Delete an issue |

### Notifications

| Method | Endpoint | Description |
|---|---|---|
| GET | `/notifications` | Get notifications |
| GET | `/notifications/unread-count` | Get unread notification count |
| PATCH | `/notifications/read-all` | Mark all notifications as read |
| PATCH | `/notifications/:notificationId/read` | Mark a notification as read |
| DELETE | `/notifications/:notificationId` | Delete a notification |
| DELETE | `/notifications` | Delete all notifications |

**Note:** All project, task, issue, notification, and protected account endpoints require authentication. Authentication endpoints are subject to rate limiting.

---

## Automated Testing

The backend uses the built-in Node.js test runner and Supertest.

Run the complete backend test suite:

```bash
npm --prefix server test
```

The current verified test result:

| Result | Count |
|---|---:|
| Total tests | 120 |
| Passed | 120 |
| Failed | 0 |

The test suite covers authentication, profile and preferences, projects, tasks, issues, notifications, validation, and access control.

### Test Database Configuration

Configure `MONGODB_TEST_URI` to use a separate test database.

Example:

```env
MONGODB_TEST_URI=mongodb://127.0.0.1:27017/devtrack_test
```

Do not point the automated test suite at a production database or a database containing important personal data.

---

## Production Build

To create a production frontend build:

```bash
npm --prefix client run build
```

To preview the production build locally:

```bash
npm --prefix client run preview
```

The production frontend files are generated in:

```text
client/dist/
```

---

## Environment and Security Notes

- Real `.env` files are excluded through `.gitignore`.
- `.env.example` files are provided as configuration references.
- Passwords are hashed before storage.
- JWT authentication protects private application resources.
- Authentication requests are rate-limited.
- Helmet provides additional HTTP security headers.
- CORS is configured through the backend environment.
- Users should only access their own protected resources.
- Never publish database credentials, JWT secrets, or other private configuration.

---

## Future Enhancements

Potential areas for future development include:

- Advanced project analytics and reporting.
- Improved task and issue workflows.
- Additional dashboard visualizations.
- Team collaboration and role-based access.
- Project activity history.
- Deployment and continuous integration.
- Expanded frontend automated testing.

---

## Author

**Manav Gathibandhe**

GitHub: [MANAVGATHIBANDHE](https://github.com/MANAVGATHIBANDHE)

Repository: [DevTrack](https://github.com/MANAVGATHIBANDHE/DevTrack)

---

## License

This project is developed as a software engineering portfolio and assessment project.
