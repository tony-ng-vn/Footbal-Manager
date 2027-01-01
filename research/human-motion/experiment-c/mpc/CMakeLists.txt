cmake_minimum_required(VERSION 3.18)
project(step_mpc LANGUAGES CXX)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)
set(CMAKE_CXX_STANDARD 17)
set(ABSL_PROPAGATE_CXX_STD ON)
add_subdirectory(${DEPS}/absl absl EXCLUDE_FROM_ALL)
set(M ${DEPS}/mjpc/mjpc)
# Keep upstream untouched. Make sampling deterministic per tick and candidate.
file(READ ${M}/planners/sampling/planner.cc sampler)
string(REPLACE "absl::BitGen gen_;" "std::mt19937 gen_(42u + 128u * unsigned(std::lround(start_time/model->opt.timestep)) + i);" sampler "${sampler}")
file(WRITE ${CMAKE_CURRENT_BINARY_DIR}/sampling.cc "#include <random>\n${sampler}")
# Worker assignment must not leak a previous candidate's constraint warmstart.
file(READ ${M}/trajectory.cc rollout)
string(REPLACE "// set initial time" "mju_zero(data->qacc_warmstart, nv);\n  // set initial time" rollout "${rollout}")
file(WRITE ${CMAKE_CURRENT_BINARY_DIR}/trajectory.cc "${rollout}")
add_library(step SHARED bridge.cc
  ${CMAKE_CURRENT_BINARY_DIR}/sampling.cc ${CMAKE_CURRENT_BINARY_DIR}/trajectory.cc
  ${M}/planners/sampling/policy.cc ${M}/planners/planner.cc ${M}/spline/spline.cc
  ${M}/task.cc ${M}/threadpool.cc ${M}/states/state.cc ${M}/norm.cc ${M}/utilities.cc)
target_include_directories(step PRIVATE ${DEPS}/mjpc ${MUJOCO}/include)
if(APPLE)
  set(MJLIB ${MUJOCO}/libmujoco.3.3.7.dylib)
else()
  set(MJLIB ${MUJOCO}/libmujoco.so.3.3.7)
  target_link_options(step PRIVATE -Wl,-z,defs)
endif()
target_link_libraries(step PRIVATE ${MJLIB} absl::check absl::log
  absl::flat_hash_map absl::random_random absl::random_distributions absl::strings)
