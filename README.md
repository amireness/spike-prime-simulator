# Robot Academy · SPIKE Prime Simulator

[Launch Robot Academy](https://amireness.github.io/spike-prime-simulator/)

Program the same simulated SPIKE Prime Advanced Driving Base in two classroom lessons. Students use Blockly and a 3D testing arena on the same screen. **Previous** and **Next** move through the guides. In Lesson 5, **Show me how** loads an editable example. In Lesson 6, teachers can load answer programs in preview mode.

## Lessons

- **Lesson 5 — Advanced Driving Base** covers the A + E drive motors, wheel calibration, forward and reverse movement, steering, and signed yaw. It includes exact 45°, 90°, and 135° turns, timed turns, the original complete driving program, debugging, and a championship quiz.
- **Lesson 6 — My Blocks** is a roughly 60-minute lesson with 27 experiments across Movement Review (5 min), Create Your First My Block (10 min), Button Controller (10 min), Square Challenge (15 min), and Robot Navigator (12 min). A 15-question Championship Quiz takes about 8 min. Students build reusable actions and test them on a 50 cm square course with two markers 50 cm apart.

The [LEGO Education Lesson 5 reference](https://education.lego.com/en-us/lessons/prime-competition-ready/assembling-an-advanced-driving-base/) and [Lesson 6 reference](https://education.lego.com/en-us/lessons/prime-competition-ready/my-code-our-program/) use the Advanced Driving Base. The Lesson 6 example in Robot Academy includes three editable stacks. **When program starts** configures A + E at 50% and sets 27.63 cm per rotation. **Define Forward** stores a two-rotation move. **When right hub button pressed** calls **Forward**. Run Robot initializes the program. Press **Right hub button** to move 55.26 cm.

## Classroom controls

- The app always opens on **Choose a lesson**. Select either lesson and use **Resume lesson** to pick up saved work. **Change lesson** saves the current program and returns to the chooser.
- **Switch Student** lets students create a nickname profile or resume an existing one. Each student has separate programs, progress, quiz answers and timers for both lessons. Existing browser saves are brought into a profile on first open.
- **Student Challenge Mode** starts the selected lesson’s timer when the lab opens. The countdown continues across lesson navigation, tab changes, and reloads. Students can practice after time expires.
- **Teacher mode** shows both lessons for each profile in this browser and exports the same report to CSV. Open an activity preview to see model answers beneath the prompts. The editable Blockly solution loads as soon as you open or switch experiments. Preview edits stay separate from student programs. The progress bars count completed experiments and checked quiz answers.
- In Lesson 6, open **My Blocks → Make a My Block**, name the definition, and place actions inside it. Drag the matching call from My Blocks into a start stack, a button stack, a repeat loop, or another definition. Click the definition’s name to rename it. Right-click the definition to delete it. Select **Run (▶)** after editing to register the updated button stacks.
- In either lesson, select **Inspect** for a close-up, then select a part in the 3D view or from the **Robot component** menu. Select a telemetry reading to see what it measures. Use **3D** or **Top** to return to the course view.
- **Pause** holds the current action. **Step** runs one action. **Stop** ends the run and disarms button events. **Reset Robot** returns the robot to the starting position and clears the trail.

The arena uses an ideal differential-drive model. Positive steering turns right, negative steering turns left, and yaw wraps at ±180°. Resetting yaw sets the current facing direction to zero. Wait-until comparisons read the sensor as the robot moves. An unreachable wait stops the motors and displays feedback. Use **Top** to compare paths and distances against the mat.

## Offline and Windows backup

Open the web app once while online and wait for **Offline ready**. You can then close it and reopen the same URL offline in the same browser profile. When **Reload to update** appears, select it when you’re ready to open the new version. The app saves your current student program as the page reloads.

For a Windows 10 or 11 laptop that needs to start offline on its first use, extract the entire **Robot Academy Offline.zip** and double-click **Robot Academy.exe**. Keep the launcher window open during class. It opens `http://127.0.0.1:8765/` in the default browser. The package uses Windows’ built-in .NET Framework and needs no downloads or dependency installation. Copy the same ZIP to other laptops and follow the enclosed `START-HERE.txt`.

The local launcher and the hosted site use different browser addresses, so each has its own saved student profiles. Use the same browser profile and address whenever students resume work. Use Teacher mode on the address where the students worked to export their results.

To build a fresh Windows package from this repository, run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/package-windows.ps1` from the project root after installing the build dependencies. The unpacked launcher and portable ZIP are written to `RobotAcademy.local/`.

## Develop and deploy

Install Node.js 24, then run:

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Use Chrome with WebGL enabled. In Windows PowerShell, use `npm.cmd` if execution policy blocks `npm.ps1`. The production site is built into `dist/` and served over HTTP. Vite uses relative asset paths for the GitHub Pages repository subpath.

The existing GitHub Pages workflow runs the automated tests and production build, publishes on pushes to `main`, and records the deployment URL in GitHub Actions.

## Lesson 7 and Live Classroom

See [classroom setup, architecture, and privacy](CLASSROOM.md) for Lesson 7, teacher sign-in, and backend deployment.
