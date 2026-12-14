---
# ALUMNI ENTRY
# Every .md file in this alumni/ folder appears as one row in "Alumni Members" on the Team page.
# Only the name, degree, years, and current position are shown; alumni get no profile page.
#
# Two ways to add someone:
#  1. A current member leaves: MOVE their file from src/content/people/ into this folder and fill in
#     `graduated` and `current_position` in it. Nothing else needs to change: their group
#     (PhD & Postdocs, MS, Visiting, Undergraduate), degree, and years are worked out from
#     `category`, `role`, `start_year`, and `graduated`. Their photo, bio, and links stay in the
#     file but are no longer shown. Move the file back to make them a current member again.
#  2. Someone who never had a profile: copy this file, rename it firstname-lastname.md, fill it in.
#
# Optional overrides (use them when the automatic values are wrong):
#   alumni_group: phd | ms | visiting | undergrad
#   degree: "PhD"            # label before the years, e.g. "Postdoc", "Visiting Scholar", "Intern"
#   years: "2021–2025"       # instead of start_year–graduated
name: Firstname Lastname
alumni_group: phd
degree: "PhD"
years: "2021–2025"
current_position: "Position, Company or University"
---
