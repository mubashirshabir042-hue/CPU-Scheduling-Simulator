"""
Assignment No 01 - Operating Systems (CSC203)
CPU Scheduling Algorithms - main menu (Step 1 ... Step 7)

Each algorithm lives in its own file:
    fcfs.py          1. FCFS
    sjf.py           2. SJF (Preemptive / SRTF)
    priority.py      3. Priority (Preemptive, lower number = higher priority)
    round_robin.py   4. Round Robin (time quantum)
    common.py        input, Gantt chart, averages (shared)

Run:  python main.py
"""

import fcfs
import priority
import round_robin
import sjf
from common import read_int

ALGORITHMS = {
    1: ("FCFS", fcfs.run),
    2: ("SJF (Preemptive / SRTF)", sjf.run),
    3: ("Priority (Preemptive)", priority.run),
    4: ("Round Robin", round_robin.run),
}


def show_menu():
    print("\n" + "=" * 52)
    print(" Which Algorithm you want to Run? (All are Preemptive)")
    print("=" * 52)
    print(" 1. Press 1 for FCFS Algorithm")
    print(" 2. Press 2 for SJF Algorithm")
    print(" 3. Press 3 for Priority Algorithm")
    print(" 4. Press 4 for Round Robin Algorithm")


def ask_again():
    """Step 6: You want to run another Algorithm (Y/N)?"""
    while True:
        answer = input("\nYou want to run another Algorithm (Y/N)? ").strip().upper()
        if answer in ("Y", "N"):
            return answer == "Y"
        print("  Please press Y or N.")


def main():
    while True:
        show_menu()                                          # Step 1
        choice = read_int("Enter your choice: ", 0)
        if choice in ALGORITHMS:                             # Step 2
            name, run = ALGORITHMS[choice]
            print(f"\n--- {name} ---")
            run()                                            # Step 3 - 5
        else:
            print("Invalid choice, please press 1, 2, 3 or 4.")
            continue

        if not ask_again():                                  # Step 6
            print("Program terminated. Goodbye!")            # Step 7
            break


if __name__ == "__main__":
    try:
        main()
    except (KeyboardInterrupt, EOFError):        # Ctrl+C or closed input
        print("\nProgram terminated. Goodbye!")
