# DevTrack — Developer Project & Task Management System

DevTrack is a full-stack MERN application designed to help developers organize projects, manage tasks, monitor progress, and maintain a clear overview of their development work.

It provides a centralized dashboard, project management, task tracking, and secure user authentication.

## Features

### Authentication
- User registration and login.
- Password hashing using bcryptjs.
- JWT-based authentication.
- Protected application routes and API endpoints.
- Authentication request rate limiting.

### Dashboard
- Overview of total projects.
- Project status statistics: planning, active, completed, and on hold.
- High-priority project count.
- Recently updated projects.
- Navigation to project and task management.

### Project Management
- Create, view, update, and delete projects.
- Project status and priority management.
- Due-date management.
- Search and filtering.
- User-specific project access.

### Task Management
- Create, view, update, and delete tasks.
- Associate tasks with projects.
- Task status: To Do, In Progress, and Done.
- Priority management and due dates.
- Search and filtering by status, priority, and project.
- Ownership and project-assignment validation.

### Validation and Security
- Request validation using Zod.
- Password hashing with bcryptjs.
- JWT authentication middleware.
- Helmet security headers.
- CORS configuration.
- Authentication rate limiting.
- Centralized error handling.
- User ownership checks for project and task operations.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite 8 |
| Routing | React Router |
| HTTP client | Axios |
| UI icons | Lucide React |
| Backend | Node.js, Express 5 |
| Database | MongoDB, MongoDB Atlas |
| ODM | Mongoose |
| Authentication | JSON Web Tokens, bcryptjs |
| Validation | Zod |
| Security | Helmet, CORS, express-rate-limit |
| Logging | Morgan |
| Testing | Node.js Test Runner, Supertest |
| Development | Nodemon, Git, GitHub, VS Code |

## Application Screenshots

### Login
![DevTrack Login](docs/screenshots/login.png)

### Registration
![DevTrack Registration](docs/screenshots/register.png)

### Dashboard
![DevTrack Dashboard](docs/screenshots/dashboard.png)

### Project Management
![DevTrack Projects](docs/screenshots/projects.png)

### Create Project
![DevTrack Create Project](docs/screenshots/createProject.png)

### Task Management
![DevTrack Tasks](docs/screenshots/tasks.png)

## Project Architecture

```text
DevTrack/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── Register.jsx
│   │   │   ├── Projects.jsx
│   │   │   └── Tasks.jsx
│   │   ├── routes/
│   │   │   └── ProtectedRoute.jsx
│   │   ├── services/
│   │   │   ├── api.js
│   │   │   ├── projectService.js
│   │   │   └── taskService.js
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── index.css
│   ├── .env.example
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── validators/
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   │   ├── auth.test.js
│   │   ├── project.test.js
│   │   └── task.test.js
│   ├── .env.example
│   └── package.json
│
├── docs/
│   └── screenshots/
│
├── .gitignore
└── README.md
```

## API Documentation

The backend exposes REST API endpoints under `/api`.

### Health Check

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Check API and database health |

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | Authenticate a user |
| GET | `/api/auth/me` | Retrieve authenticated user details |

### Projects

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/projects` | Create a project |
| GET | `/api/projects` | Retrieve projects |
| GET | `/api/projects/:projectId` | Retrieve a project |
| PATCH | `/api/projects/:projectId` | Update a project |
| DELETE | `/api/projects/:projectId` | Delete a project |
| GET | `/api/projects/dashboard/stats` | Retrieve dashboard statistics |

### Tasks

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/tasks` | Create a task |
| GET | `/api/tasks` | Retrieve tasks |
| GET | `/api/tasks/:taskId` | Retrieve a task |
| PATCH | `/api/tasks/:taskId` | Update a task |
| DELETE | `/api/tasks/:taskId` | Delete a task |

Protected endpoints require a valid JWT in the request's `Authorization` header:

```text
Authorization: Bearer <token>
```

## Installation and Setup

### Prerequisites

- Node.js and npm.
- MongoDB local installation or MongoDB Atlas account.
- Git.
- Visual Studio Code.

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

### 4. Configure backend environment variables

Create `server/.env` using `server/.env.example` as a template.

Configure your own database connection and a strong, unique JWT secret.

Example:

```env
PORT=5000
CLIENT_URL=http://localhost:5173

MONGODB_URI=mongodb://127.0.0.1:27017/devtrack
MONGODB_TEST_URI=mongodb://127.0.0.1:27017/devtrack_test

JWT_SECRET=your_own_secure_random_secret
JWT_EXPIRES_IN=1h

NODE_ENV=development
```

Replace the example database configuration with your own MongoDB connection details when using MongoDB Atlas.

Never commit real environment files or credentials.

### 5. Configure frontend environment variables

Create `client/.env` using `client/.env.example`:

```env
VITE_API_URL=http://localhost:5000/api
```

### 6. Start the backend

```bash
npm --prefix server run dev
```

Backend default address:

`http://localhost:5000`

### 7. Start the frontend

Open another terminal in the project root:

```bash
npm --prefix client run dev
```

Frontend default address:

`http://localhost:5173`

### 8. Run automated tests

```bash
npm --prefix server test
```

The automated test suite uses the separate `devtrack_test` database. Configure `MONGODB_TEST_URI` accordingly. Do not point the test database configuration at a production database.

### 9. Build the frontend

```bash
npm --prefix client run build
```

## Testing and Verification

The backend automated test suite currently contains **52 passing tests**.

| Test area | Coverage |
|---|---|
| Authentication | Registration, login, invalid credentials, JWT protection |
| Projects | CRUD operations, validation, search, filtering, ownership |
| Dashboard | Statistics, empty-user results, authentication |
| Tasks | CRUD operations, validation, filtering, project assignment, ownership |

Latest verified result:

```text
tests 52
pass 52
fail 0
cancelled 0
skipped 0
```

Tests use Supertest and the Node.js built-in test runner.

## AI-Assisted Development — Code0

The Code0 VS Code extension was used as a development-support tool for reviewing the application and identifying potential improvements.

Four review activities were performed:

| Activity | Purpose |
|---|---|
| Architecture analysis | Review application structure and separation of responsibilities |
| Frontend analysis | Review React components, application structure, and frontend implementation |
| Backend security analysis | Review authentication, validation, and security considerations |
| Test coverage review | Examine automated test coverage and identify potential gaps |

Review reports are available in the project root:

- `analysis_summary.md`
- `frontend_analysis.md`
- `security_analysis.md`
- `test_coverage_review.md`

AI-generated recommendations were treated as suggestions rather than automatically accepted changes. Findings were considered against the actual implementation and manually verified where possible, including running the automated test suite and checking application functionality.

### Example Code0 Tasks

1. Analyze the application architecture and identify opportunities to improve separation of concerns.
2. Review the React frontend for component organization, maintainability, and potential issues.
3. Review backend authentication, authorization, validation, and security practices.
4. Analyze the automated API tests and identify missing test scenarios.

### Development Experience with AI

Code0 supported the development process by providing code reviews, highlighting potential risks, and helping identify areas for improvement.

The development process also involved manually implementing features, debugging API and frontend behavior, reviewing generated suggestions, and independently verifying functionality through automated tests.

AI assistance was used as a development aid; implementation decisions and verification remained part of the development process.

## Known Limitations and Future Improvements

- Issue tracking is not implemented yet; it is planned as a future module.
- Notification functionality is not fully implemented.
- JWT tokens are currently stored in browser `localStorage`. This introduces additional exposure in the event of cross-site scripting (XSS); a more hardened production authentication design should be considered.
- Production deployment and hosting configuration are not included.
- Additional end-to-end testing and production-scale performance testing are future improvements.
- The current implementation is intended as a functional project-management application, not a fully featured enterprise project-management platform.

## Future Scope

- Issue and bug tracking.
- Team collaboration and role-based access control.
- Real-time notifications.
- Activity history and audit logs.
- Enhanced analytics and reporting.
- Secure production deployment.
- Additional automated frontend and end-to-end tests.

## Author

**Manav Gathibandhe**

GitHub: [MANAVGATHIBANDHE](https://github.com/MANAVGATHIBANDHE)

---

*DevTrack — Organize projects. Track tasks. Build better.*